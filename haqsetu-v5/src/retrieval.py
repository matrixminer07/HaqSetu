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
    else:
        top1 = pairs[0][1]
        if not scoped and top1 < 0.14:
            return 'outside', 'below_keyword_floor'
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
    active_pairs = pairs if live else keyword_pairs
    dec, reason = decision_with_reason(q, active_pairs, live, patterns, th)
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


def _tokenize_words(text: str) -> list[str]:
    clean = re.sub(r'[\u0964\u0965\u06d4\u060c\u061f\u1c7e\u1c7f.,!?;:\'"()\[\]{}<>/\\|\-_]+', ' ', text.lower())
    return [w for w in clean.split() if w]


def detect_language_info(q: str) -> dict:
    """Deterministic Unicode script counting and curated vocabulary language detection across 24 options."""
    if not q or not isinstance(q, str) or not q.strip():
        return {'lang': 0, 'confidence': 'uncertain', 'candidates': [0], 'script': 'none', 'reason': 'empty_input'}

    # Strip shared punctuation (including Devanagari danda U+0964/U+0965, Arabic/Urdu full stop U+06D4, Ol Chiki mucaad U+1C7E)
    stripped = re.sub(r'[\u0964\u0965\u06d4\u060c\u061f\u1c7e\u1c7f\s0-9.,!?;:\'"()\[\]{}<>/\\|\-_@#$%^&*+=~`]+', '', q)
    if not stripped:
        return {'lang': 0, 'confidence': 'uncertain', 'candidates': [0], 'script': 'none', 'reason': 'punctuation_only'}

    counts = {
        'arabic': len(re.findall(r'[\u0600-\u06ff]', stripped)),
        'telugu': len(re.findall(r'[\u0c00-\u0c7f]', stripped)),
        'tamil': len(re.findall(r'[\u0b80-\u0bff]', stripped)),
        'kannada': len(re.findall(r'[\u0c80-\u0cff]', stripped)),
        'malayalam': len(re.findall(r'[\u0d00-\u0d7f]', stripped)),
        'gujarati': len(re.findall(r'[\u0a80-\u0aff]', stripped)),
        'gurmukhi': len(re.findall(r'[\u0a00-\u0a7f]', stripped)),
        'oriya': len(re.findall(r'[\u0b00-\u0b7f]', stripped)),
        'ol_chiki': len(re.findall(r'[\u1c50-\u1c7f]', stripped)),
        'meetei': len(re.findall(r'[\uabc0-\uabff]', stripped)),
        'bengali': len(re.findall(r'[\u0980-\u09ff]', stripped)),
        'devanagari': len(re.findall(r'[\u0900-\u0963\u0966-\u097f]', stripped)),
        'latin': len(re.findall(r'[A-Za-z]', stripped)),
    }

    indic_scripts = [k for k, v in counts.items() if k != 'latin' and v > 0]
    if indic_scripts:
        script = max(indic_scripts, key=lambda k: counts[k])
    elif counts['latin'] > 0:
        script = 'latin'
    else:
        return {'lang': 0, 'confidence': 'uncertain', 'candidates': [0], 'script': 'other', 'reason': 'unknown_script'}

    ql = q.lower()
    words = _tokenize_words(q)
    word_set = set(words)

    unique_map = {
        'telugu': 3,
        'tamil': 6,
        'kannada': 7,
        'malayalam': 8,
        'gujarati': 5,
        'gurmukhi': 9,
        'oriya': 10,
        'ol_chiki': 22,
        'meetei': 19,
    }
    if script in unique_map:
        return {
            'lang': unique_map[script],
            'confidence': 'high',
            'candidates': [unique_map[script]],
            'script': script,
            'reason': f'unique_script_{script}',
        }

    if script == 'arabic':
        # Sindhi distinct Perso-Arabic letters or vocabulary
        if re.search(r'[ڄڃڇڊڍڌڏڙڦڪڳڱڻٻڀٺٿ]', q) or word_set & {'آهي', 'آهن', 'منهنجو', 'منهنجي', 'بينڪ', 'اڪائونٽ', 'پيسا', 'سنڌي', 'کاتي', 'بند', 'توهان'}:
            if re.search(r'[ڄڃڇڊڍڌڏڙڦڪڳڱڻٻڀٺٿ]', q) or word_set & {'آهي', 'آهن', 'منهنجو', 'منهنجي', 'سنڌي', 'بينڪ', 'اڪائونٽ', 'توهان'}:
                return {'lang': 14, 'confidence': 'high', 'candidates': [14, 12], 'script': 'arabic', 'reason': 'sindhi_markers'}
        # Kashmiri distinct Perso-Arabic vowels/diacritics (U+065A, U+065B, U+06C6, U+06CA, U+06C4, U+06CE) or vocabulary
        if re.search(r'[ۄۆؠٲٳࢮٚٛۆۉ]', q) or 'ٚ' in q or 'ٛ' in q or word_set & {
            'میون', 'چھ', 'چُھ', 'چھیہ', 'کشمیر', 'پونسہ', 'پیسہٕ', 'اکاونٹ', 'تُہند', 'گوٚومُت', 'گوٚو',
            'باپتھ', 'کتھہٕ', 'بینکس', 'بینکَس', 'اکاؤنٹس', 'منز', 'سٕتؠ', 'کٔرِو', 'پُژھِو', 'وُچھِو', 'ہاوان', 'ہیٚکہِ'
        } or 'कॉशुर' in q or 'ٕ' in q or 'ٔ' in q:
            return {'lang': 13, 'confidence': 'high', 'candidates': [13, 12], 'script': 'arabic', 'reason': 'kashmiri_markers'}
        if word_set & {'ہے', 'ہیں', 'میرا', 'میری', 'نہیں', 'اکاؤنٹ', 'بینک', 'روپے', 'طلبہ', 'وظیفہ', 'کھاتہ', 'آپ'}:
            return {'lang': 12, 'confidence': 'high', 'candidates': [12], 'script': 'arabic', 'reason': 'urdu_markers'}
        return {'lang': 12, 'confidence': 'uncertain', 'candidates': [12, 13, 14], 'script': 'arabic', 'reason': 'arabic_shared_uncertain'}

    if script == 'bengali':
        # Check Manipuri in Bengali script before 'ৱ' (shared in Manipuri words like ৱারোল / পাসৱার্দ / কেৱাইসি)
        mni_words = {
            'মৈতৈলোন', 'ঐগী', 'লোইশিনখ্রে', 'অদোমগী', 'পৈশা', 'ফংদ্রি', 'বেঙ্ক', 'বেঙ্কতা', 'বেঙ্কনা',
            'একাউন্ত', 'একাউন্তদা', 'থিংজিল্লে', 'থিংজিনখ্রে', 'হাংদোকপা', 'স্কোলারসিপ', 'নহাক্কী',
            'অমসুং', 'নৎত্রগা', 'য়াই', 'য়েংশিল্লু', 'তৌবিয়ু', 'হায়বিয়ু', 'শিজিন্নৌ', 'শেল', 'মতাংদা',
            'থবক', 'লেপ্পে', 'ফংদবা', 'চান্নদবা', 'ওফিসিয়েল', 'পোর্তেল', 'পোর্তেলদা', 'ৱা', 'ৱারোল'
        }
        mni_morph = any(w.endswith(('খ্রে', 'বগে', 'বরা', 'বিয়ু', 'দ্রি', 'ল্লে', 'প্পে', 'কখ্রে', 'গনি', 'দুনা', 'ক্কী')) for w in words)
        if (word_set & mni_words) or ('োর্তেল' in q or 'স্কোলারসিপ' in q or 'বেঙ্ক' in q or mni_morph):
            return {'lang': 19, 'confidence': 'high', 'candidates': [19, 4], 'script': 'bengali', 'reason': 'manipuri_markers'}
        # Assamese distinct character ৰ (U+09F0), ৱ (U+09F1) or Assamese words
        if 'ৰ' in q or 'ৱ' in q or word_set & {'অসমীয়া', 'মোৰ', 'হৈছে', 'নহয়', 'নহয়', 'আপোনাৰ', 'মই', 'কৰা', 'পোৱা', 'টকা', 'একাউণ্টটো', 'বেংকৰ', 'বৃত্তি', 'বেংকত'}:
            return {'lang': 11, 'confidence': 'high', 'candidates': [11, 4], 'script': 'bengali', 'reason': 'assamese_markers'}
        if word_set & {'আমার', 'আমি', 'হয়েছে', 'হয়েছে', 'হয়েছিল', 'হয়েছিল', 'ব্যাংক', 'অ্যাকাউন্ট', 'অ্যাকাউন্টটি', 'টাকা', 'বৃত্তি', 'স্কলারশিপ', 'বন্ধ', 'ফ্রিজ', 'আধার', 'আপনার', 'ব্যাংকে'}:
            return {'lang': 4, 'confidence': 'high', 'candidates': [4], 'script': 'bengali', 'reason': 'bengali_markers'}
        return {'lang': 4, 'confidence': 'uncertain', 'candidates': [4, 11, 19], 'script': 'bengali', 'reason': 'bengali_shared_uncertain'}

    if script == 'devanagari':
        scores = {
            2: 0,   # Marathi
            16: 0,  # Nepali
            15: 0,  # Sanskrit
            17: 0,  # Konkani
            18: 0,  # Maithili
            20: 0,  # Bodo
            21: 0,  # Dogri
            22: 0,  # Santali
            1: 0,   # Hindi
        }
        vocab = {
            2: {'आहे', 'आहेत', 'नाही', 'नाहीत', 'माझे', 'माझ्या', 'तुमचे', 'तुमच्या', 'बँक', 'बँकेचे', 'बँकेत', 'खाते', 'खात्यात', 'शिष्यवृत्ती', 'झाले', 'झाला', 'गोठवले', 'नाकारला', 'जुळत', 'पैसे', 'अर्ज', 'करा', 'तपासा', 'पडले', 'ठेव', 'माहिती', 'वेगळी', 'चुकीची', 'बाकी', 'रकमेवर', 'शकते', 'बंदी'},
            16: {'छ', 'छैन', 'छन्', 'भएको', 'गरेको', 'गरिएको', 'तपाईंको', 'तपाईं', 'मेरो', 'नेपाली', 'खातामा', 'रकम', 'भएन', 'बैंकमा', 'छात्रवृत्ति', 'पठाइएको', 'रोकिएको', 'खुला', 'गर्नुहोस्', 'सकेन', 'मिल्दैन', 'खाँदैन', 'हुन', 'बाँकी', 'छानिएको', 'यकिन'},
            15: {'अस्ति', 'नास्ति', 'भवति', 'भवतः', 'तव', 'मम', 'संस्कृतम्', 'वित्तकोश', 'वित्तकोशलेखः', 'लेखा', 'लेखः', 'पिहितः', 'पिहिता', 'छात्रवृत्तिः', 'धनम्', 'कथम्', 'निवेदनम्', 'सत्यापनम्', 'अभवत्', 'वर्तते', 'करोतु', 'पृच्छतु', 'निश्चिनोतु', 'मेलयतु', 'अभिज्ञाता', 'दत्ता', 'निरस्ता', 'निरस्तम्'},
            17: {'आसा', 'आसात', 'म्हजें', 'म्हजे', 'म्हज्या', 'तुमचें', 'तुमच्या', 'कोंकणी', 'खातें', 'खात्याक', 'खात्याची', 'खात्यांत', 'पयशे', 'जालें', 'जालां', 'जाल्या', 'ना', 'जाला', 'बँकेचें', 'बँकेंत', 'बँकेक', 'शिष्यवृत्तीचें', 'वेव्हार', 'न्हयकारलो', 'न्हयकारला', 'तपशील', 'उगडिल्ल्या', 'चेर', 'उरल्या', 'भरल्या', 'मर्यादा'},
            18: {'अछि', 'हमर', 'हमरा', 'अहाँक', 'केँ', 'सँ', 'मे', 'मैथिली', 'नै', 'भेल', 'पइसा', 'बैंकक', 'खातामे', 'रुपैया', 'नहि', 'करू', 'जमा', 'चाही', 'देब', 'राशि'},
            20: {'आंनि', 'आं', 'नोंथांनि', 'जाबाय', 'बड़ो', 'रां', 'फैयाखै', 'खालामनाय', 'गोनां', 'खाथा', 'खाथाजों', 'थाखाय', 'बेंकाव', 'बैंकनो', 'बैंकजों', 'एकाउन्ट', 'एकाउन्टा', 'जायाखै', 'दासिमबो', 'गैया', 'फरायसा', 'जुक्ति', 'नांगौ', 'थासारि', 'पेमेन्ट', 'सिनायथि', 'फोरमानबिलाइ', 'आद्रा', 'रायज्लाय', 'सोगोम', 'होबथानाय'},
            21: {'होई', 'गेआ', 'गेई', 'गया', 'ऐ', 'एह्', 'न', 'तुंदा', 'तुंदे', 'डोगरी', 'सां', 'पैहे', 'नेईं', 'खाते', 'इदे', 'साडा', 'मेरा', 'च', 'गी', 'शा', 'कन्नै', 'अजें', 'जुडेया', 'चाहिदे', 'पता', 'करो', 'गल्ल', "ब'रे", 'पौंदा'},
            22: {'इञाक्', 'आकाना', 'संताली', 'बाङ', 'बंदो', 'कौड़ी', 'टांका', 'बैंक', 'इञ'},
            1: {'है', 'हैं', 'हूँ', 'मेरा', 'मेरी', 'मेरे', 'आपका', 'आपकी', 'आपके', 'नहीं', 'गया', 'गई', 'खाता', 'बैंक', 'छात्रवृत्ति', 'पैसे', 'कैसे', 'क्या', 'बाकी', 'क्यों', 'अटक', 'लंबित', 'सत्यापन', 'द्वारा', 'लिए', 'करें'},
        }
        distinctive = {
            2: {'आहे', 'आहेत', 'माझे', 'माझ्या', 'झाले', 'शिष्यवृत्ती', 'बँकेचे', 'गोठवले', 'नाही', 'अर्ज', 'पडले', 'खात्यात', 'रकमेवर', 'शकते'},
            16: {'छ', 'छैन', 'छन्', 'भएको', 'गरिएको', 'तपाईंको', 'नेपाली', 'भएन', 'मेरो', 'गर्नुहोस्', 'सकेन', 'मिल्दैन', 'खाँदैन'},
            15: {'अस्ति', 'नास्ति', 'भवतः', 'संस्कृतम्', 'लेखः', 'पिहितः', 'छात्रवृत्तिः', 'धनम्', 'मम', 'लेखा', 'वित्तकोश', 'अभवत्', 'वर्तते', 'करोतु', 'निश्चिनोतु', 'मेलयतु', 'अभिज्ञाता', 'निरस्ता'},
            17: {'आसा', 'म्हजें', 'कोंकणी', 'खातें', 'पयशे', 'जालें', 'जालां', 'जाल्या', 'बँकेक', 'बँकेचें', 'न्हयकारलो', 'न्हयकारला', 'वेव्हार', 'उगडिल्ल्या', 'चेर', 'भरल्या'},
            18: {'अछि', 'हमर', 'अहाँक', 'केँ', 'सँ', 'मैथिली', 'भेल', 'बैंकक', 'खातामे', 'नहि', 'चाही'},
            20: {'आंनि', 'नोंथांनि', 'जाबाय', 'बड़ो', 'रां', 'फैयाखै', 'खालामनाय', 'खाथाजों', 'जायाखै', 'दासिमबो', 'गैया', 'बेंकाव', 'बैंकनो', 'नांगौ', 'फोरमानबिलाइ', 'सिनायथि', 'एकाउन्ट'},
            21: {'होई', 'गेआ', 'गेई', 'ऐ', 'एह्', 'डोगरी', 'तुंदा', 'तुंदे', 'सां', 'पैहे', 'नेईं', 'च', 'गी', 'शा', 'कन्नै', 'जुडेया', 'चाहिदे'},
            22: {'इञाक्', 'आकाना', 'संताली', 'बाङ', 'बंदो'},
            1: {'है', 'हैं', 'नहीं', 'हो', 'गया', 'गई', 'मेरा', 'मेरी', 'कैसे', 'क्या', 'आपके', 'आपका', 'द्वारा'},
        }
        for lid, lex in vocab.items():
            hits = len(word_set & lex)
            dhits = len(word_set & distinctive.get(lid, set()))
            scores[lid] = hits + 2 * dhits
        # Morphological cues across shared-script Devanagari languages
        if 'ॅ' in q or 'ळ' in q:
            scores[2] += 2
            scores[17] += 1
        if 'ः' in q or any(w.endswith(('ः', 'म्', 'तु', 'ते', 'त्')) for w in words):
            scores[15] += 3
        if 'आंनि' in q or 'नोंथांनि' in q or 'फोरमान' in q or 'थासारि' in q or 'गोरोन्थि' in q or any(w.endswith(('बाय', 'गौ', 'नाय', 'आव', 'खौ')) for w in words):
            scores[20] += 3
        if 'अहाँक' in q or 'केँ' in q or 'सँ' in q:
            scores[18] += 4
        if 'तुंदे' in q or 'तुंदा' in q or 'गी' in word_set or 'नेईं' in word_set:
            scores[21] += 3
        if 'न्हयकार' in q or 'वेव्हार' in q or 'फुडल' in q or 'पयश' in q or 'खात्या' in q:
            scores[17] += 3
        if 'नुहोस्' in q or 'मिल्दैन' in q or 'खाँदैन' in q:
            scores[16] += 3

        ranked = sorted(scores.items(), key=lambda x: (-x[1], 0 if x[0] == 1 else x[0]))
        best_lang, best_score = ranked[0]
        second_score = ranked[1][1]
        if best_score == 0:
            return {'lang': 1, 'confidence': 'uncertain', 'candidates': [1, 2, 16], 'script': 'devanagari', 'reason': 'devanagari_no_markers'}
        uncertain = (best_score == second_score) or (best_score <= 2 and second_score > 0)
        return {
            'lang': best_lang,
            'confidence': 'uncertain' if uncertain else 'high',
            'candidates': [lid for lid, sc in ranked[:3] if sc > 0] or [best_lang],
            'script': 'devanagari',
            'reason': 'devanagari_vocab',
        }

    # Latin script: Hinglish vs English scoring (never fail simply because 'account'/'bank' appears)
    hinglish_strong = {
        'mera', 'meri', 'mere', 'khata', 'khatam', 'hai', 'hain', 'ho', 'hua', 'hui',
        'nahi', 'nhi', 'nai', 'kya', 'kyu', 'kyun', 'kaise', 'kab', 'kahan', 'paisa',
        'paise', 'jama', 'band', 'baki', 'baaki', 'abhi', 'tak', 'aaya', 'aaye', 'aayi',
        'karo', 'karna', 'chalu', 'ruk', 'ruka', 'atka', 'atke', 'galat', 'naam', 'tarikh',
        'saal', 'se', 'ko', 'ka', 'ki', 'ke', 'mein', 'me', 'par', 'pe', 'aur', 'bhi',
        'wala', 'wale', 'wali', 'apna', 'apne', 'tumhara', 'humara', 'haan', 'tha', 'thi',
        'rha', 'raha', 'rahi', 'karde', 'kardena', 'batao', 'bataye', 'dekho', 'mil', 'mila'
    }
    english_strong = {
        'the', 'is', 'are', 'was', 'were', 'am', 'be', 'been', 'being', 'has', 'have',
        'had', 'does', 'did', 'my', 'your', 'our', 'their', 'this', 'that', 'these',
        'how', 'what', 'why', 'when', 'where', 'which', 'who', 'can', 'could', 'would',
        'should', 'permanently', 'closed', 'frozen', 'dormant', 'pending', 'rejected',
        'mismatch', 'invalid', 'inactive', 'suspended', 'turning', 'unclaimed', 'branch',
        'please', 'help', 'verify', 'verification', 'identity', 'documents', 'transfer',
        'receiving', 'scholarship', 'stuck', 'unable', 'check', 'planets', 'orbit', 'guitar', 'recipe'
    }
    # Sentence-level evidence survives additional English banking vocabulary.
    phrase = ' '.join(words)
    if re.search(r'\b(?:band|freeze|frozen|block|blocked|pending|stuck|galat|baki|baaki|nahi|nhi|atka|hua|hui|gaya|gayi|raha|rahi) (?:hai|hain|tha|thi)\b|\b(?:nahi|nhi) (?:aaya|aayi|mila|mili|hua|hui|ho)\b|\bho (?:gaya|gayi)\b', phrase):
        return {'lang': 23, 'confidence': 'high', 'candidates': [23, 0], 'script': 'latin', 'reason': 'hinglish_phrase'}
    hi_score = len(word_set & hinglish_strong)
    en_score = len(word_set & english_strong)

    if hi_score >= 2 and hi_score >= en_score:
        return {'lang': 23, 'confidence': 'high', 'candidates': [23, 0], 'script': 'latin', 'reason': 'hinglish_markers'}
    if hi_score == 1 and en_score == 0:
        return {'lang': 23, 'confidence': 'uncertain', 'candidates': [23, 0], 'script': 'latin', 'reason': 'single_hinglish_marker'}
    if en_score > hi_score:
        return {'lang': 0, 'confidence': 'high', 'candidates': [0], 'script': 'latin', 'reason': 'english_markers'}
    return {'lang': 0, 'confidence': 'uncertain', 'candidates': [0, 23], 'script': 'latin', 'reason': 'latin_short_or_mixed'}


def detect_language(q: str) -> int:
    """Backward-compatible helper returning integer language index (0..23)."""
    return detect_language_info(q)['lang']



