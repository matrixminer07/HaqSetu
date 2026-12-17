"""HaqSetu V6.2 Checkpointed Cross-Language Benchmark (672 Queries) & Param 2 Similarity Heatmap Runner."""
import argparse
import json
import statistics
import sys
import threading
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'src'
sys.path.insert(0, str(SRC))

import app
import retrieval

OUT_DIR = ROOT / 'evaluation' / 'v6_2'
OUT_DIR.mkdir(parents=True, exist_ok=True)
Q672_PATH = ROOT / 'evaluation' / 'queries_672.txt'
DEFAULT_URL = 'http://127.0.0.1:3000'


def load_q672():
    rows = []
    for idx, line in enumerate(Q672_PATH.read_text(encoding='utf8').splitlines()):
        if not line.strip():
            continue
        lidx, lname, exp, q = line.split('|', 3)
        rows.append({'idx': idx, 'langIdx': int(lidx), 'language': lname, 'expected': exp, 'query': q})
    return rows


def post_json(url, payload, timeout=45):
    req = urllib.request.Request(
        url,
        data=json.dumps(payload, ensure_ascii=False).encode('utf8'),
        headers={'Content-Type': 'application/json'},
    )
    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = json.load(r)
    wall_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    return data, wall_ms


def run_crosslang(base_url, limit=None, workers=4):
    queries = load_q672()
    ckpt_path = OUT_DIR / '.ckpt-crosslang672.json'
    lock = threading.Lock()
    done = {}
    if ckpt_path.exists():
        for row in json.loads(ckpt_path.read_text(encoding='utf8')):
            if not row.get('error'):
                done[row['idx']] = row

    pending = [q for q in queries if q['idx'] not in done]
    if limit is not None:
        pending = pending[:limit]

    def one(item):
        idx = item['idx']
        q = item['query']
        try:
            data, wall_ms = post_json(base_url.rstrip('/') + '/search', {
                'q': q,
                'mode': 'baseline',
                'includeDiagnostics': True,
                'bypassCache': True,
            })
            pairs = data.get('param', [])
            det = data.get('detectedLang')
            return idx, {
                'idx': idx,
                'langIdx': item['langIdx'],
                'language': item['language'],
                'expected': item['expected'],
                'query': q,
                'returned': [p[0] for p in pairs],
                'scores': [[p[0], p[1]] for p in pairs],
                'decision': data.get('decision', 'match'),
                'detectedLang': det,
                'detectCorrect': (det == item['langIdx']),
                'ms': data.get('ms', wall_ms),
                'wallMs': wall_ms,
                'error': None,
            }
        except Exception as exc:
            return idx, {
                'idx': idx,
                'langIdx': item['langIdx'],
                'language': item['language'],
                'expected': item['expected'],
                'query': q,
                'returned': [],
                'scores': [],
                'decision': 'error',
                'detectedLang': None,
                'detectCorrect': False,
                'ms': None,
                'error': str(exc),
            }

    w = max(1, min(6, int(workers)))
    with ThreadPoolExecutor(max_workers=w) as pool:
        futs = [pool.submit(one, it) for it in pending]
        for fut in as_completed(futs):
            idx, rec = fut.result()
            with lock:
                done[idx] = rec
                ckpt_path.write_text(json.dumps([done[k] for k in sorted(done)], ensure_ascii=False), encoding='utf8')

    ordered = [done[k] for k in sorted(done)]
    complete = len(ordered) == len(queries) and all(not x.get('error') for x in ordered)
    if complete:
        lookup = {r[0]: r[1] for r in app.ROWS}
        ok = [x for x in ordered if not x.get('error')]
        failed = [x for x in ordered if x.get('error')]
        n = max(1, len(ok))
        top1 = sum(bool(x['returned']) and x['returned'][0] == x['expected'] for x in ok)
        top3 = sum(x['expected'] in x['returned'][:3] for x in ok)
        shown_top3 = sum(x['decision'] == 'match' and x['expected'] in x['returned'][:3] for x in ok)
        dest = sum(bool(x['returned']) and lookup.get(x['returned'][0]) == lookup.get(x['expected']) for x in ok)
        det_ok = sum(bool(x['detectCorrect']) for x in ok)
        rrs = [1.0 / (x['returned'][:3].index(x['expected']) + 1) if x['expected'] in x['returned'][:3] else 0.0 for x in ok]
        ms_vals = sorted(float(x['ms']) for x in ok if isinstance(x.get('ms'), (int, float)))

        per_lang = []
        for lidx in range(24):
            batch = [x for x in ok if x['langIdx'] == lidx]
            bn = max(1, len(batch))
            t1 = sum(bool(x['returned']) and x['returned'][0] == x['expected'] for x in batch)
            t3 = sum(x['expected'] in x['returned'][:3] for x in batch)
            st3 = sum(x['decision'] == 'match' and x['expected'] in x['returned'][:3] for x in batch)
            ds = sum(bool(x['returned']) and lookup.get(x['returned'][0]) == lookup.get(x['expected']) for x in batch)
            dt = sum(bool(x['detectCorrect']) for x in batch)
            l_rrs = [1.0 / (x['returned'][:3].index(x['expected']) + 1) if x['expected'] in x['returned'][:3] else 0.0 for x in batch]
            l_ms = sorted(float(x['ms']) for x in batch if isinstance(x.get('ms'), (int, float)))
            per_lang.append({
                'langIdx': lidx,
                'language': batch[0]['language'] if batch else str(lidx),
                'total': len(batch),
                'top1': t1,
                'top1Pct': round(t1 * 100.0 / bn, 1),
                'top3': t3,
                'top3Pct': round(t3 * 100.0 / bn, 1),
                'shownTop3': st3,
                'dest': ds,
                'destPct': round(ds * 100.0 / bn, 1),
                'detectCorrect': dt,
                'detectPct': round(dt * 100.0 / bn, 1),
                'mrr': round(sum(l_rrs) / bn, 4),
                'medianMs': round(statistics.median(l_ms), 1) if l_ms else 0.0,
            })

        out = {
            'dataset': 'haqsetu-v5/evaluation/queries_672.txt (28 issues x 24 languages = 672 queries)',
            'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
            'total': len(ok),
            'failedCount': len(failed),
            'hits': {
                'top1': top1,
                'top1Pct': round(top1 * 100.0 / n, 1),
                'top3': top3,
                'top3Pct': round(top3 * 100.0 / n, 1),
                'shownTop3': shown_top3,
                'shownTop3Pct': round(shown_top3 * 100.0 / n, 1),
                'destination': dest,
                'destinationPct': round(dest * 100.0 / n, 1),
                'detectCorrect': det_ok,
                'detectPct': round(det_ok * 100.0 / n, 1),
                'mrr': round(sum(rrs) / n, 4),
                'medianMs': round(statistics.median(ms_vals), 1) if ms_vals else 0.0,
                'p95Ms': round(ms_vals[min(len(ms_vals) - 1, int(0.95 * (len(ms_vals) - 1)))], 1) if ms_vals else 0.0,
            },
            'perLanguage': per_lang,
            'crossLang': retrieval.cross_language_consistency(ok, app.ROWS),
            'failedRequests': failed,
            'results': ok,
        }
        (OUT_DIR / 'crosslang_672.json').write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding='utf8')
        md = [
            '# HaqSetu V6.2 Cross-Language Benchmark (672 Queries = 28 Issues × 24 Languages)',
            '',
            f"- **Top-1 accuracy**: {top1}/{len(ok)} ({out['hits']['top1Pct']}%)",
            f"- **Top-3 accuracy**: {top3}/{len(ok)} ({out['hits']['top3Pct']}%)",
            f"- **Shown Top-3 accuracy**: {shown_top3}/{len(ok)} ({out['hits']['shownTop3Pct']}%)",
            f"- **MRR @ 3**: {out['hits']['mrr']:.4f}",
            f"- **Destination accuracy**: {dest}/{len(ok)} ({out['hits']['destinationPct']}%)",
            f"- **Language detection accuracy**: {det_ok}/{len(ok)} ({out['hits']['detectPct']}%)",
            f"- **Median latency**: {out['hits']['medianMs']} ms | **P95 latency**: {out['hits']['p95Ms']} ms",
            f"- **Failed requests**: {len(failed)}",
            '',
            '| Lang | Total | Top-1 | Top-3 | MRR | Dest | Lang Detect | Median ms |',
            '| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |',
        ]
        for pl in per_lang:
            md.append(
                f"| {pl['language']} | {pl['total']} | {pl['top1']}/{pl['total']} ({pl['top1Pct']}%) | "
                f"{pl['top3']}/{pl['total']} ({pl['top3Pct']}%) | {pl['mrr']:.4f} | {pl['dest']}/{pl['total']} | "
                f"{pl['detectCorrect']}/{pl['total']} ({pl['detectPct']}%) | {pl['medianMs']} ms |"
            )
        (OUT_DIR / 'crosslang_672.md').write_text('\n'.join(md) + '\n', encoding='utf8')
        ckpt_path.unlink(missing_ok=True)
    print(f'crosslang_672: {len(done)}/{len(queries)} complete={complete}')


def run_heatmap(base_url, workers=4):
    """Compute genuine 24x24 Param 2 cross-language cosine similarity matrix via live /pair across 3 canonical issues."""
    qrows = load_q672()
    by_lang_issue = {(r['langIdx'], r['expected']): r['query'] for r in qrows}
    langs = [(r['langIdx'], r['language']) for r in sorted({r['langIdx']: r for r in qrows}.values(), key=lambda x: x['langIdx'])]
    sample_issues = ['12', '43', '59']  # Bank (Frozen account), College (Institute reg), Profile (Invalid Aadhaar)

    # First warm cache cleanly (72 unique strings) via /pair against English
    pairs_to_fetch = []
    for iid in sample_issues:
        en_q = by_lang_issue[(0, iid)]
        for lidx in range(1, 24):
            pairs_to_fetch.append((iid, lidx, en_q, by_lang_issue[(lidx, iid)]))

    def warm(item):
        iid, lidx, q1, q2 = item
        post_json(base_url.rstrip('/') + '/pair', {'q': q1, 'other': q2})
        return iid, lidx

    with ThreadPoolExecutor(max_workers=max(1, min(4, int(workers)))) as pool:
        for _ in pool.map(warm, pairs_to_fetch):
            pass

    # Compute full 24x24 matrix averaged across the 3 canonical issues (cached inside QUERY_CACHE -> fast exact dot products)
    sums = [[0.0] * 24 for _ in range(24)]
    for iid in sample_issues:
        for i in range(24):
            sums[i][i] += 1.0
            for j in range(i + 1, 24):
                res, _ = post_json(base_url.rstrip('/') + '/pair', {'q': by_lang_issue[(i, iid)], 'other': by_lang_issue[(j, iid)]})
                sim = float(res['similarity'])
                sums[i][j] += sim
                sums[j][i] += sim

    matrix = [[round(sums[i][j] / len(sample_issues), 4) for j in range(24)] for i in range(24)]
    payload = {
        'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'model': 'param2-embedding',
        'sampleIssues': sample_issues,
        'languages': [{'idx': lidx, 'name': lname} for lidx, lname in langs],
        'matrix': matrix,
    }
    (OUT_DIR / 'similarity_heatmap.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding='utf8')
    off_diag = [matrix[i][j] for i in range(24) for j in range(i + 1, 24)]
    print(f'similarity_heatmap 24x24 built via live /pair: mean_off_diag={round(sum(off_diag)/len(off_diag), 4)} min={min(off_diag)} max={max(off_diag)}')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--mode', choices=['crosslang', 'heatmap'], required=True)
    parser.add_argument('--url', default=DEFAULT_URL)
    parser.add_argument('--limit', type=int, default=None)
    parser.add_argument('--workers', type=int, default=4)
    args = parser.parse_args()
    if args.mode == 'crosslang':
        run_crosslang(args.url, args.limit, args.workers)
    elif args.mode == 'heatmap':
        run_heatmap(args.url, args.workers)


if __name__ == '__main__':
    main()
