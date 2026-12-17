"""V5 unit and regression tests. Requires no PARAM_API_KEY."""
import json
import sys
import tempfile
import threading
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'src'))

import app
import retrieval

# 1. Data & reference integrity
assert len(app.ROWS) == 28
assert len(app.ACTIONS) == 28
assert sum(len(x) for x in app.REFS.values()) == 48
assert len(set(i for x in app.REFS.values() for i in x)) == 48

v5 = json.loads((ROOT / 'src' / 'data_v5.json').read_text(encoding='utf8'))
assert len(v5['groups']) == 4
assert len(v5['issues']) == 28
for r in app.ROWS:
    iid = r[0]
    item = v5['issues'][iid]
    assert item['dest'] == r[1]
    for field in ('titles', 'explanations', 'actions', 'contact', 'questions'):
        assert len(item[field]) == 24 and all(isinstance(x, str) and x.strip() for x in item[field])
    assert len(item['steps']) == 3 and all(len(s) == 24 for s in item['steps'])
    assert len(item['checklist']) == 3 and all(len(c) == 24 for c in item['checklist'])
    assert len(item['related']) >= 2

# 2. Multi-vector facet construction & deterministic scoring
facets = retrieval.build_multivector_texts(app.ROWS, app.ACTIONS)
assert len(facets) == 28
assert all(set(f.keys()) == {'id', 'en', 'indic', 'cues'} for f in facets)

def fake_embed(text, stage=''):
    vec = [0.0] * 2048
    for idx, f in enumerate(facets):
        if text in (f['en'], f['indic'], f['cues']):
            vec[idx] = 1.0
            return vec
    # Query 'freeze' points to row index 5 (id '12')
    vec[5] = 1.0
    return vec

with tempfile.TemporaryDirectory() as t:
    mv_entries = retrieval.multivector_index(fake_embed, Path(t), app.URL, app.ROWS, app.ACTIONS, app.save)
    assert len(mv_entries) == 28
    top_pairs, details = retrieval.score_multivector(fake_embed('freeze'), mv_entries)
    assert top_pairs[0][0] == '12'
    assert details['12']['aggregated'] == 1.0

# 3. Query LRU cache & threshold diagnostics
cache = retrieval.QueryVectorCache(maxsize=2)
assert cache.get('k1') is None
cache.put('k1', [1.0])
cache.put('k2', [2.0])
assert cache.get('k1') == [1.0]
cache.put('k3', [3.0]) # evicts k2
assert cache.get('k2') is None
assert cache.stats()['hits'] == 1 and cache.stats()['misses'] == 2

th = retrieval.parse_thresholds({'clarifyBelow': 0.70, 'marginGap': 0.05})
dec, reason = retrieval.decision_with_reason('My account is frozen', [('12', 0.65), ('6', 0.50)], True, app.PATTERNS, th)
assert dec == 'clarify' and reason == 'below_clarify_threshold'
dec2, reason2 = retrieval.decision_with_reason('My account is frozen', [('12', 0.75), ('6', 0.50)], True, app.PATTERNS, th)
assert dec2 == 'match' and reason2 == 'confident_match'

# 4. Real V3 evaluation analytics & cross-language consistency
p_v3 = json.loads((ROOT / 'evaluation' / 'param2.json').read_text(encoding='utf8'))
k_v3 = json.loads((ROOT / 'evaluation' / 'keyword.json').read_text(encoding='utf8'))
ana_p = retrieval.compute_eval_analytics(p_v3, app.ROWS)
ana_k = retrieval.compute_eval_analytics(k_v3, app.ROWS)
assert ana_p['mrr'] > ana_k['mrr'] > 0.5
assert sum(sum(row_dict.values()) for row_dict in ana_p['destConfusion'].values()) == 240
cl_p = retrieval.cross_language_consistency(p_v3['results'], app.ROWS)
assert cl_p['issuesEvaluated'] == 28 and cl_p['unanimousTop1'] > 0

# 5. Page generation, offline preview, PWA assets, and HTTP handler smoke test
offline_html = app.page(True)
assert b'HaqSetu Pocket Pass' in offline_html
assert b'manifest.webmanifest' in offline_html
for pwa_file in ('index.html', 'manifest.webmanifest', 'sw.js', 'icon.svg', 'pwa-192.png', 'pwa-512.png', 'apple-touch-icon.png'):
    assert (ROOT / 'docs' / pwa_file).exists(), f'Missing docs/{pwa_file}'

with tempfile.TemporaryDirectory() as t, patch.object(app, 'ROOT', Path(t)), patch.object(app, 'LIVE', False):
    srv = ThreadingHTTPServer(('127.0.0.1', 0), app.Handler)
    port = srv.server_address[1]
    th_srv = threading.Thread(target=srv.serve_forever, daemon=True)
    th_srv.start()
    try:
        with urllib.request.urlopen(f'http://127.0.0.1:{port}/health', timeout=5) as r:
            assert json.load(r)['ok'] is True
        req = urllib.request.Request(
            f'http://127.0.0.1:{port}/search',
            data=json.dumps({'q': 'account frozen', 'includeDiagnostics': True}).encode(),
            headers={'Content-Type': 'application/json'}
        )
        with urllib.request.urlopen(req, timeout=5) as r:
            res = json.load(r)
            assert res['decision'] == 'match'
            assert res['keyword'][0][0] == '12'
            assert res['diagnostics']['mode'] == 'keyword'
        ev_req = urllib.request.Request(
            f'http://127.0.0.1:{port}/event',
            data=json.dumps({'event': 'pocket_pass'}).encode(),
            headers={'Content-Type': 'application/json'}
        )
        with urllib.request.urlopen(ev_req, timeout=5) as r:
            assert json.load(r)['pocket_pass'] == 1
    finally:
        srv.shutdown()
        srv.server_close()

print('V5 unit, multi-vector, cache, diagnostics, analytics, PWA, and HTTP handler tests passed')
