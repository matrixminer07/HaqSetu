"""Deterministic V5 retrieval, multi-vector aggregation, caching, and diagnostics.

Constraint compliance:
- Uses only BharatGen param2-embedding vectors (2048-d L2-normalized) supplied via embed_fn.
- Zero external models, zero learned rerankers, zero LLM calls.
- Preserves baseline single-vector retrieval intact.
"""
from __future__ import annotations

import hashlib
import json
import math
import re
import statistics
import threading
from collections import OrderedDict
from pathlib import Path

DEFAULT_THRESHOLDS = {
    'cosFloor': 0.36,
    'clarifyBelow': 0.53,
    'marginGap': 0.025,
    'marginCeiling': 0.62,
}

DEFAULT_MV_WEIGHTS = (0.55, 0.30, 0.15)


class QueryVectorCache:
    """Thread-safe bounded LRU cache for normalized query embeddings."""

    def __init__(self, maxsize: int = 128):
        self.maxsize = max(1, int(maxsize))
        self._store: OrderedDict[str, list[float]] = OrderedDict()
        self._lock = threading.Lock()
        self.hits = 0
        self.misses = 0

    def get(self, key: str) -> list[float] | None:
        with self._lock:
            val = self._store.get(key)
            if val is not None:
                self._store.move_to_end(key)
                self.hits += 1
                return val
            self.misses += 1
            return None

    def put(self, key: str, value: list[float]) -> None:
        with self._lock:
            self._store[key] = value
            self._store.move_to_end(key)
            while len(self._store) > self.maxsize:
                self._store.popitem(last=False)

    def stats(self) -> dict[str, int]:
        with self._lock:
            return {'size': len(self._store), 'maxsize': self.maxsize, 'hits': self.hits, 'misses': self.misses}


def parse_thresholds(raw: dict | None = None) -> dict[str, float]:
    out = dict(DEFAULT_THRESHOLDS)
    if not isinstance(raw, dict):
        return out
    bounds = {
        'cosFloor': (0.10, 0.80),
        'clarifyBelow': (0.20, 0.85),
        'marginGap': (0.0, 0.25),
        'marginCeiling': (0.30, 0.95),
    }
    for k, (lo, hi) in bounds.items():
        if k in raw:
            try:
                v = float(raw[k])
                if math.isfinite(v):
                    out[k] = round(min(hi, max(lo, v)), 4)
            except (TypeError, ValueError):
                pass
    return out


def build_multivector_texts(rows: list[list[str]], actions: list[list[str]]) -> list[dict[str, str]]:
    """Create 3 deterministic curated text facets per issue from existing rows + actions."""
    facets = []
    for row, act in zip(rows, actions):
        iid, dest, title_en, exp_en, title_hi, title_mr, title_te, cues = row
        act_hi, act_mr, act_te = act
        facets.append({
            'id': iid,
            'en': f'{title_en}. {exp_en}',
            'indic': f'{title_hi} | {title_mr} | {title_te} | {act_hi} | {act_mr} | {act_te}',
            'cues': f'{title_en} {dest} {cues}',
        })
    return facets


def dot(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b, strict=True))


def multivector_index(embed_fn, root: Path, url: str, rows: list[list[str]], actions: list[list[str]], save_fn) -> list[dict]:
    """Load or embed and disk-cache the 3 facet vectors per issue."""
    facet_texts = build_multivector_texts(rows, actions)
    out = []
    for entry, row in zip(facet_texts, rows):
        vecs = {}
        for facet_key in ('en', 'indic', 'cues'):
            txt = entry[facet_key]
            digest = hashlib.sha256((url + '|mv:' + facet_key + '|' + txt).encode('utf8')).hexdigest()
            cpath = root / ('.cache-mv-' + digest)
            if not cpath.exists():
                save_fn(cpath, embed_fn(txt, f'Guide row {row[0]} ({facet_key})'))
            vecs[facet_key] = json.loads(cpath.read_text(encoding='utf8'))
        out.append({'id': entry['id'], 'vectors': vecs})
    return out


def score_multivector(
    q_vec: list[float],
    mv_entries: list[dict],
    weights: tuple[float, float, float] = DEFAULT_MV_WEIGHTS,
    top_k: int = 3,
) -> tuple[list[tuple[str, float]], dict[str, dict[str, float]]]:
    """Aggregate facet cosine similarities deterministically without any learned model."""
    w_max, w_mean, w_min = weights
    scored = []
    details: dict[str, dict[str, float]] = {}
    for item in mv_entries:
        vecs = item['vectors']
        s_en = dot(vecs['en'], q_vec)
        s_in = dot(vecs['indic'], q_vec)
        s_cu = dot(vecs['cues'], q_vec)
        vals = (s_en, s_in, s_cu)
        agg = w_max * max(vals) + w_mean * (sum(vals) / 3.0) + w_min * min(vals)
        iid = item['id']
        scored.append((iid, round(agg, 5)))
        details[iid] = {
            'en': round(s_en, 4),
            'indic': round(s_in, 4),
            'cues': round(s_cu, 4),
            'aggregated': round(agg, 4),
        }
    scored.sort(key=lambda x: -x[1])
    return scored[:top_k], details


def analyze_flags(q: str, patterns: dict[str, str]) -> dict[str, bool]:
    ql = q.lower()
    return {k: bool(re.search(pattern, ql)) for k, pattern in patterns.items()}


def decision_with_reason(
    q: str,
    pairs: list[tuple[str, float]],
    live: bool,
    patterns: dict[str, str],
    thresholds: dict[str, float] | None = None,
) -> tuple[str, str]:
    th = parse_thresholds(thresholds)
    flags = analyze_flags(q, patterns)
    words = q.strip().split()
    if flags.get('other') and not (flags.get('scope') or flags.get('type')):
        return 'outside', 'precheck_other_topic'
    if not flags.get('specific') and not flags.get('type') and flags.get('vague') and len(words) <= 6:
        return 'clarify', 'precheck_short_vague'

    scoped = flags.get('scope') or flags.get('type') or flags.get('specific')
    if not pairs:
        return ('clarify', 'no_candidates_scoped') if scoped else ('outside', 'no_candidates_unscoped')

    if live:
        top1 = pairs[0][1]
        if top1 < th['cosFloor'] and not scoped:
            return 'outside', 'below_cosine_floor'
        if top1 < th['clarifyBelow']:
            return ('clarify', 'below_clarify_threshold') if scoped else ('outside', 'below_clarify_unscoped')
        if len(pairs) > 1 and (top1 - pairs[1][1]) < th['marginGap'] and top1 < th['marginCeiling']:
            return 'clarify', 'narrow_top2_margin'
    return 'match', 'confident_match' if live else 'keyword_overlap_match'


def build_diagnostics(
    q: str,
    pairs: list[tuple[str, float]],
    keyword_pairs: list[tuple[str, float]],
    live: bool,
    patterns: dict[str, str],
    tokens_fn,
    docs: list[str],
    rows: list[list[str]],
    thresholds: dict[str, float] | None = None,
    mode: str = 'baseline',
    mv_details: dict[str, dict[str, float]] | None = None,
    cache_hit: bool = False,
) -> dict:
    th = parse_thresholds(thresholds)
    flags = analyze_flags(q, patterns)
    dec, reason = decision_with_reason(q, pairs, live, patterns, th)
    active_pairs = pairs if live else keyword_pairs
    top1 = active_pairs[0][1] if len(active_pairs) > 0 else 0.0
    top2 = active_pairs[1][1] if len(active_pairs) > 1 else 0.0
    q_tokens = tokens_fn(q)
    matched_tokens = {}
    for iid, _ in keyword_pairs[:3]:
        idx = next((i for i, r in enumerate(rows) if r[0] == iid), -1)
        if idx >= 0:
            overlap = sorted(q_tokens & tokens_fn(docs[idx]))
            matched_tokens[iid] = overlap[:8]

    out = {
        'mode': mode if live else 'keyword',
        'decision': dec,
        'reason': reason,
        'flags': flags,
        'wordCount': len(q.strip().split()),
        'top1Score': round(top1, 4),
        'top2Score': round(top2, 4),
        'margin': round(top1 - top2, 4) if len(active_pairs) > 1 else None,
        'thresholds': th,
        'matchedTokens': matched_tokens,
        'cacheHit': cache_hit,
    }
    if mv_details and active_pairs:
        out['facets'] = {iid: mv_details[iid] for iid, _ in active_pairs if iid in mv_details}
    return out


def compute_eval_analytics(dataset: dict, rows: list[list[str]]) -> dict:
    """Compute MRR, latency distribution, per-language accuracy, confusion, and failure buckets from real eval JSON."""
    results = dataset.get('results', [])
    lookup = {r[0]: r[1] for r in rows}
    valid = [x for x in results if str(x.get('expected', '')).isdigit()]
    rrs = []
    ms_list = []
    dest_confusion = {d: {'Bank': 0, 'College': 0, 'Profile': 0, 'None': 0} for d in ('Bank', 'College', 'Profile')}
    per_lang: dict[str, dict[str, int | float]] = {}
    failure_buckets = {
        'unsupported_account_14': 0,
        'decision_rule_abstain': 0,
        'same_destination_confusion': 0,
        'cross_destination_confusion': 0,
    }

    for item in results:
        if isinstance(item.get('ms'), (int, float)):
            ms_list.append(float(item['ms']))

    for item in valid:
        exp = str(item['expected'])
        ret = [str(r) for r in item.get('returned', [])]
        dec = item.get('decision', 'match')
        lang = item.get('language', 'Unknown')
        if lang not in per_lang:
            per_lang[lang] = {'total': 0, 'top1': 0, 'top3': 0, 'shownTop3': 0, 'dest': 0}
        per_lang[lang]['total'] += 1
        if ret and ret[0] == exp:
            per_lang[lang]['top1'] += 1
        if exp in ret[:3]:
            per_lang[lang]['top3'] += 1
        if dec == 'match' and exp in ret[:3]:
            per_lang[lang]['shownTop3'] += 1
        exp_dest = lookup.get(exp, 'Bank')
        pred_dest = lookup.get(ret[0], 'None') if ret else 'None'
        if exp_dest in dest_confusion:
            dest_confusion[exp_dest][pred_dest if pred_dest in dest_confusion[exp_dest] else 'None'] += 1
        if ret and pred_dest == exp_dest:
            per_lang[lang]['dest'] += 1

        if exp in ret:
            rank_pos = ret.index(exp) + 1
            rrs.append(1.0 / rank_pos)
        else:
            rrs.append(0.0)

        if not (dec == 'match' and ret and ret[0] == exp):
            if exp == '14' and exp not in ret[:3]:
                failure_buckets['unsupported_account_14'] += 1
            elif dec != 'match' and exp in ret[:3]:
                failure_buckets['decision_rule_abstain'] += 1
            elif ret and pred_dest == exp_dest:
                failure_buckets['same_destination_confusion'] += 1
            else:
                failure_buckets['cross_destination_confusion'] += 1

    ms_sorted = sorted(ms_list)
    latency = {}
    if ms_sorted:
        p95_idx = min(len(ms_sorted) - 1, int(0.95 * (len(ms_sorted) - 1)))
        latency = {
            'medianMs': round(statistics.median(ms_sorted), 1),
            'p95Ms': round(ms_sorted[p95_idx], 1),
            'minMs': round(ms_sorted[0], 1),
            'maxMs': round(ms_sorted[-1], 1),
        }

    return {
        'mrr': round(sum(rrs) / max(1, len(rrs)), 4),
        'latency': latency,
        'perLanguage': per_lang,
        'destConfusion': dest_confusion,
        'failureBuckets': failure_buckets,
    }


def cross_language_consistency(results: list[dict], rows: list[list[str]]) -> dict:
    """Measure how consistently different language phrasings of each issue retrieve the same Top-1/Destination."""
    lookup = {r[0]: r[1] for r in rows}
    by_issue: dict[str, list[dict]] = {}
    for item in results:
        exp = str(item.get('expected', ''))
        if exp.isdigit():
            by_issue.setdefault(exp, []).append(item)
    consistent_top1 = 0
    consistent_dest = 0
    all_correct = 0
    for iid, items in by_issue.items():
        top1s = [x['returned'][0] if x.get('returned') else '' for x in items]
        dests = [lookup.get(t, '') for t in top1s]
        if len(set(top1s)) == 1 and top1s[0] != '':
            consistent_top1 += 1
        if len(set(dests)) == 1 and dests[0] != '':
            consistent_dest += 1
        if all(t == iid for t in top1s):
            all_correct += 1
    total_issues = max(1, len(by_issue))
    return {
        'issuesEvaluated': len(by_issue),
        'unanimousTop1': consistent_top1,
        'unanimousDestination': consistent_dest,
        'allLanguagesCorrectTop1': all_correct,
        'unanimousTop1Pct': round(consistent_top1 * 100.0 / total_issues, 1),
    }


def detect_language(q: str) -> int:
    """Deterministic Unicode script and vocabulary-based language detection across 24 language options."""
    if not q or not isinstance(q, str):
        return 0
    ql = q.lower()
    
    # 1. Arabic script (Urdu, Kashmiri, Sindhi)
    if re.search(r'[\u0600-\u06ff]', q):
        if 'کشمیر' in q or 'कॉशुर' in q: return 13 # Kashmiri
        if 'سنڌي' in q: return 14 # Sindhi
        return 12 # Urdu
        
    # 2. Telugu
    if re.search(r'[\u0c00-\u0c7f]', q): return 3
    # 3. Tamil
    if re.search(r'[\u0b80-\u0bff]', q): return 6
    # 4. Bengali / Assamese
    if re.search(r'[\u0980-\u09ff]', q):
        if 'অসমীয়া' in q or 'বৰ্ষ' in q: return 11 # Assamese
        return 4 # Bengali
    # 5. Gujarati
    if re.search(r'[\u0a80-\u0aff]', q): return 5
    # 6. Kannada
    if re.search(r'[\u0c80-\u0cff]', q): return 7
    # 7. Malayalam
    if re.search(r'[\u0d00-\u0d7f]', q): return 8
    # 8. Punjabi (Gurmukhi)
    if re.search(r'[\u0a00-\u0a7f]', q): return 9
    # 9. Odia
    if re.search(r'[\u0b00-\u0b7f]', q): return 10
    
    # 10. Devanagari (Hindi, Marathi, Nepali, Sanskrit, Dogri, Maithili, Konkani, Bodo)
    if re.search(r'[\u0900-\u097f]', q):
        if any(w in ql for w in ('आहे', 'माझे', 'बँकेचे', 'शिष्यवृत्ती', 'नाकारला', 'जुळत')): return 2 # Marathi
        if any(w in ql for w in ('छ ', 'छैन', 'तपाईंको', 'नेपाली')): return 16 # Nepali
        if any(w in ql for w in ('अस्ति', 'मम', 'भवतः', 'संस्कृतम्')): return 15 # Sanskrit
        if any(w in ql for w in ('मैथिली', 'अछि')): return 18 # Maithili
        if any(w in ql for w in ('डोगरी', 'सां')): return 21 # Dogri
        if any(w in ql for w in ('कोंकणी', 'आसा')): return 17 # Konkani
        return 1 # Default Hindi
        
    # 11. Roman script: check Hinglish vs English
    hinglish_markers = ('mera', 'khata', 'freeze', 'hai', 'kya', 'nahi', 'kaise', 'aadhar', 'paisa', 'jama', 'band', 'scholarship', 'form', 'bank', 'account', 'college')
    if any(w in ql.split() for w in hinglish_markers) and not any(w in ql.split() for w in ('the', 'and', 'my', 'is', 'for', 'account')):
        return 23 # Hinglish
        
    return 0 # Default English

