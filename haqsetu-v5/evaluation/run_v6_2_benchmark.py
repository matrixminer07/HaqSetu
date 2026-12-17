"""HaqSetu V6.2 Checkpointed Benchmark Runner (Keyword vs Single-Vector Param 2 vs Multi-Vector Param 2).

Reads haqsetu-v5/evaluation/queries.txt (300 queries) and saves genuine measured outputs
into haqsetu-v5/evaluation/v6_2/ without touching V3 or V4 archives.
"""
import argparse
import json
import statistics
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'src'))

import app
import retrieval

OUT_DIR = ROOT / 'evaluation' / 'v6_2'
OUT_DIR.mkdir(parents=True, exist_ok=True)
QUERIES_PATH = ROOT / 'evaluation' / 'queries.txt'
DEFAULT_URL = 'http://127.0.0.1:3000'


def load_queries():
    rows = []
    for idx, line in enumerate(QUERIES_PATH.read_text(encoding='utf8').splitlines()):
        if not line.strip():
            continue
        lang, exp, q = line.split('|', 2)
        rows.append({'idx': idx, 'language': lang, 'expected': exp, 'query': q})
    return rows


def post_search(base_url, query, mode, bypass_cache=True, timeout=45):
    payload = {
        'q': query,
        'mode': mode,
        'includeDiagnostics': True,
        'bypassCache': bypass_cache,
    }
    req = urllib.request.Request(
        base_url.rstrip('/') + '/search',
        data=json.dumps(payload, ensure_ascii=False).encode('utf8'),
        headers={'Content-Type': 'application/json'},
    )
    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = json.load(r)
    wall_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    return data, wall_ms


def run_keyword_all(queries):
    out = []
    for item in queries:
        q = item['query']
        t0 = time.perf_counter()
        pairs = app.rank(q, False, True)
        dec, reason = retrieval.decision_with_reason(q, pairs, False, app.PATTERNS)
        ms = round((time.perf_counter() - t0) * 1000.0, 2)
        out.append({
            'idx': item['idx'],
            'language': item['language'],
            'query': q,
            'expected': item['expected'],
            'method': 'keyword',
            'returned': [p[0] for p in pairs],
            'scores': [[p[0], p[1]] for p in pairs],
            'decision': dec,
            'reason': reason,
            'ms': ms,
            'cacheHit': False,
            'detectedLang': retrieval.detect_language(q),
            'error': None,
        })
    return out


def compute_metrics(method_name, results):
    lookup = {r[0]: r[1] for r in app.ROWS}
    failed = [x for x in results if x.get('error')]
    ok_results = [x for x in results if not x.get('error')]
    valid = [x for x in ok_results if str(x['expected']).isdigit()]
    clarify_cases = [x for x in ok_results if x['expected'] == 'clarify']
    outside_cases = [x for x in ok_results if x['expected'] == 'outside']

    n_valid = max(1, len(valid))
    top1 = sum(bool(x['returned']) and x['returned'][0] == x['expected'] for x in valid)
    top3 = sum(x['expected'] in x['returned'][:3] for x in valid)
    shown_top3 = sum(x['decision'] == 'match' and x['expected'] in x['returned'][:3] for x in valid)
    dest = sum(bool(x['returned']) and lookup.get(x['returned'][0]) == lookup.get(x['expected']) for x in valid)

    rrs = []
    for x in valid:
        ret = x['returned'][:3]
        rrs.append(1.0 / (ret.index(x['expected']) + 1) if x['expected'] in ret else 0.0)
    mrr = round(sum(rrs) / n_valid, 4)

    clarify_ok = sum(x['decision'] == 'clarify' for x in clarify_cases)
    outside_ok = sum(x['decision'] == 'outside' for x in outside_cases)
    unrelated_fp = sum(x['decision'] == 'match' for x in outside_cases)
    unrelated_clarify = sum(x['decision'] == 'clarify' for x in outside_cases)
    labeled_wrong_match = sum(x['decision'] == 'match' and (not x['returned'] or x['returned'][0] != x['expected']) for x in valid)
    labeled_clarify_rate = round(sum(x['decision'] == 'clarify' for x in valid) * 100.0 / n_valid, 1)

    ms_vals = sorted(float(x['ms']) for x in ok_results if isinstance(x.get('ms'), (int, float)))
    median_ms = round(statistics.median(ms_vals), 1) if ms_vals else 0.0
    p95_ms = round(ms_vals[min(len(ms_vals) - 1, int(0.95 * (len(ms_vals) - 1)))], 1) if ms_vals else 0.0

    # Per-language summary (including Ambiguous/Unrelated categories)
    per_lang = {}
    for x in valid:
        lg = x['language']
        d = per_lang.setdefault(lg, {'total': 0, 'top1': 0, 'top3': 0, 'shownTop3': 0, 'dest': 0, 'rrSum': 0.0, 'ms': []})
        d['total'] += 1
        if x['returned'] and x['returned'][0] == x['expected']:
            d['top1'] += 1
        if x['expected'] in x['returned'][:3]:
            d['top3'] += 1
            d['rrSum'] += 1.0 / (x['returned'][:3].index(x['expected']) + 1)
        if x['decision'] == 'match' and x['expected'] in x['returned'][:3]:
            d['shownTop3'] += 1
        if x['returned'] and lookup.get(x['returned'][0]) == lookup.get(x['expected']):
            d['dest'] += 1
        if isinstance(x.get('ms'), (int, float)):
            d['ms'].append(float(x['ms']))

    per_lang_clean = {}
    for lg, d in per_lang.items():
        cnt = max(1, d['total'])
        per_lang_clean[lg] = {
            'total': d['total'],
            'top1': d['top1'],
            'top3': d['top3'],
            'shownTop3': d['shownTop3'],
            'dest': d['dest'],
            'top1Pct': round(d['top1'] * 100.0 / cnt, 1),
            'top3Pct': round(d['top3'] * 100.0 / cnt, 1),
            'mrr': round(d['rrSum'] / cnt, 4),
            'medianMs': round(statistics.median(d['ms']), 1) if d['ms'] else 0.0,
        }

    # Confusion matrix & failure buckets via shared analytics helper
    legacy_shape = {'results': [{'language': x['language'], 'query': x['query'], 'expected': x['expected'], 'returned': x['returned'], 'decision': x['decision'], 'ms': x['ms']} for x in ok_results]}
    ana = retrieval.compute_eval_analytics(legacy_shape, app.ROWS)

    return {
        'method': method_name,
        'total': len(ok_results),
        'retrieval': len(valid),
        'failedCount': len(failed),
        'hits': {
            'top1': top1,
            'top1Pct': round(top1 * 100.0 / n_valid, 1),
            'top3': top3,
            'top3Pct': round(top3 * 100.0 / n_valid, 1),
            'shownTop3': shown_top3,
            'shownTop3Pct': round(shown_top3 * 100.0 / n_valid, 1),
            'mrr': mrr,
            'destination': dest,
            'destinationPct': round(dest * 100.0 / n_valid, 1),
            'clarify': clarify_ok,
            'clarifyTotal': len(clarify_cases),
            'clarifyRatePct': round(clarify_ok * 100.0 / max(1, len(clarify_cases)), 1),
            'labeledClarifyPct': labeled_clarify_rate,
            'outside': outside_ok,
            'outsideTotal': len(outside_cases),
            'outsidePct': round(outside_ok * 100.0 / max(1, len(outside_cases)), 1),
            'falsePositivesUnrelated': unrelated_fp,
            'unrelatedClarifyAbstain': unrelated_clarify,
            'labeledWrongMatch': labeled_wrong_match,
            'medianMs': median_ms,
            'p95Ms': p95_ms,
        },
        'perLanguage': per_lang_clean,
        'destConfusion': ana['destConfusion'],
        'failureBuckets': ana['failureBuckets'],
        'failedRequests': failed,
        'results': ok_results,
    }


def run_live_method(method_key, api_mode, queries, base_url, limit=None, workers=1):
    from concurrent.futures import ThreadPoolExecutor, as_completed
    import threading
    ckpt_lock = threading.Lock()
    ckpt_path = OUT_DIR / f'.ckpt-{method_key}.json'
    done = {}
    if ckpt_path.exists():
        for row in json.loads(ckpt_path.read_text(encoding='utf8')):
            if not row.get('error'):
                done[row['idx']] = row

    pending = [q for q in queries if q['idx'] not in done]
    if limit is not None:
        pending = pending[:limit]

    def process_one(item):
        idx = item['idx']
        q = item['query']
        try:
            data, wall_ms = post_search(base_url, q, api_mode, bypass_cache=True)
            diag = data.get('diagnostics', {})
            pairs = data.get('param', [])
            return idx, {
                'idx': idx,
                'language': item['language'],
                'query': q,
                'expected': item['expected'],
                'method': method_key,
                'returned': [p[0] for p in pairs],
                'scores': [[p[0], p[1]] for p in pairs],
                'decision': data.get('decision', 'match'),
                'reason': diag.get('reason', ''),
                'ms': data.get('ms', wall_ms),
                'wallMs': wall_ms,
                'cacheHit': diag.get('cacheHit', False),
                'detectedLang': data.get('detectedLang'),
                'top1Score': diag.get('top1Score'),
                'top2Score': diag.get('top2Score'),
                'margin': diag.get('margin'),
                'error': None,
            }
        except Exception as exc:
            return idx, {
                'idx': idx,
                'language': item['language'],
                'query': q,
                'expected': item['expected'],
                'method': method_key,
                'returned': [],
                'scores': [],
                'decision': 'error',
                'reason': 'request_failed',
                'ms': None,
                'error': str(exc),
            }

    w = max(1, min(6, int(workers)))
    if w == 1:
        for item in pending:
            idx, rec = process_one(item)
            done[idx] = rec
            ordered = [done[k] for k in sorted(done)]
            ckpt_path.write_text(json.dumps(ordered, ensure_ascii=False), encoding='utf8')
    else:
        with ThreadPoolExecutor(max_workers=w) as pool:
            futs = [pool.submit(process_one, item) for item in pending]
            for fut in as_completed(futs):
                idx, rec = fut.result()
                with ckpt_lock:
                    done[idx] = rec
                    ordered = [done[k] for k in sorted(done)]
                    ckpt_path.write_text(json.dumps(ordered, ensure_ascii=False), encoding='utf8')

    ordered = [done[k] for k in sorted(done)]
    is_complete = len(ordered) == len(queries) and all(not x.get('error') for x in ordered)
    if is_complete:
        payload = compute_metrics(method_key, ordered)
        (OUT_DIR / f'{method_key}.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding='utf8')
    return len(done), len(queries), is_complete


def build_combined_summary():
    files = {
        'keyword': OUT_DIR / 'keyword.json',
        'param2_single': OUT_DIR / 'param2_single.json',
        'param2_multivector': OUT_DIR / 'param2_multivector.json',
    }
    if not all(p.exists() for p in files.values()):
        return False

    loaded = {k: json.loads(p.read_text(encoding='utf8')) for k, p in files.items()}
    summary = {
        'dataset': 'haqsetu-v5/evaluation/queries.txt (300 queries: 240 labeled, 30 clarify, 30 outside)',
        'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'methods': {
            k: {
                'hits': v['hits'],
                'perLanguage': v['perLanguage'],
                'destConfusion': v['destConfusion'],
                'failureBuckets': v['failureBuckets'],
                'failedCount': v['failedCount'],
                'crossLang': retrieval.cross_language_consistency(v['results'], app.ROWS),
            }
            for k, v in loaded.items()
        },
    }
    (OUT_DIR / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf8')

    lines = [
        '# HaqSetu V6.2 Live Retrieval Evaluation (300 Queries)',
        '',
        'Genuine execution against BharatGen `param2-embedding` (`bypassCache=True` on live runs). Historical V3/V4 files remain untouched.',
        '',
        '| Metric | Keyword | Param 2 Single-Vector | Param 2 Multi-Vector |',
        '| :--- | :---: | :---: | :---: |',
    ]
    rows_spec = [
        ('Top-1 (240)', lambda h: f"{h['top1']}/240 ({h['top1Pct']}%)"),
        ('Top-3 (240)', lambda h: f"{h['top3']}/240 ({h['top3Pct']}%)"),
        ('Shown Top-3 (240)', lambda h: f"{h['shownTop3']}/240 ({h['shownTop3Pct']}%)"),
        ('MRR @ 3', lambda h: f"{h['mrr']:.4f}"),
        ('Destination (240)', lambda h: f"{h['destination']}/240 ({h['destinationPct']}%)"),
        ('Clarification (30)', lambda h: f"{h['clarify']}/30 ({h['clarifyRatePct']}%)"),
        ('Out-of-scope rejection (30)', lambda h: f"{h['outside']}/30 ({h['outsidePct']}%)"),
        ('Unrelated false positives', lambda h: str(h['falsePositivesUnrelated'])),
        ('Median latency', lambda h: f"{h['medianMs']} ms"),
        ('P95 latency', lambda h: f"{h['p95Ms']} ms"),
    ]
    for label, fn in rows_spec:
        lines.append(
            f"| {label} | {fn(loaded['keyword']['hits'])} | {fn(loaded['param2_single']['hits'])} | {fn(loaded['param2_multivector']['hits'])} |"
        )
    (OUT_DIR / 'summary.md').write_text('\n'.join(lines) + '\n', encoding='utf8')
    return True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--method', choices=['keyword', 'single', 'multivector', 'summarize'], required=True)
    parser.add_argument('--url', default=DEFAULT_URL)
    parser.add_argument('--limit', type=int, default=None)
    parser.add_argument('--workers', type=int, default=1)
    args = parser.parse_args()

    queries = load_queries()
    if args.method == 'keyword':
        res = run_keyword_all(queries)
        payload = compute_metrics('keyword', res)
        (OUT_DIR / 'keyword.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding='utf8')
        print('keyword:', payload['hits'])
    elif args.method == 'single':
        cnt, tot, ok = run_live_method('param2_single', 'baseline', queries, args.url, args.limit, args.workers)
        print(f'param2_single: {cnt}/{tot} complete={ok}')
    elif args.method == 'multivector':
        cnt, tot, ok = run_live_method('param2_multivector', 'multivector', queries, args.url, args.limit, args.workers)
        print(f'param2_multivector: {cnt}/{tot} complete={ok}')

    if args.method == 'summarize' or build_combined_summary():
        built = build_combined_summary()
        print('summary built:', built)


if __name__ == '__main__':
    main()
