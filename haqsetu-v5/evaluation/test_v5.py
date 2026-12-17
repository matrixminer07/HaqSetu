"""V6.1 unit and regression tests. Requires no PARAM_API_KEY."""
import json
import sys
import tempfile
import threading
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'src'))

import app
import retrieval

# 1. Data & reference integrity (24-slot registry, all 24 locales 100% populated & validated)
assert len(app.ROWS) == 28
assert len(app.ACTIONS) == 28
assert sum(len(x) for x in app.REFS.values()) == 48
assert len(set(i for x in app.REFS.values() for i in x)) == 48

v5 = json.loads((ROOT / 'src' / 'data_v5.json').read_text(encoding='utf8'))
ui_tr = json.loads((ROOT / 'src' / 'translations_ui.json').read_text(encoding='utf8'))
assert len(ui_tr['languages']) == 24
for i, meta in enumerate(ui_tr['languages']):
    expected_status = 'verified' if i < 4 else 'draft_human_review'
    assert meta['reviewStatus'] == expected_status, f'Bad status for {i}'
    assert meta['complete'] is True
    loc = ui_tr['locales'][str(i)]
    assert loc['reviewStatus'] == expected_status
    for sec in ('ui', 'pocket', 'grievance', 'glossary', 'verify'):
        assert sec in loc and len(loc[sec]) > 0

assert len(v5['groups']) == 4
assert len(v5['issues']) == 28
for g in v5['groups']:
    for field in ('labels', 'descs'):
        assert len(g[field]) == 24
        assert all(isinstance(g[field][i], str) and g[field][i].strip() for i in range(24))

for r in app.ROWS:
    iid = r[0]
    item = v5['issues'][iid]
    assert item['dest'] == r[1]
    for field in ('titles', 'explanations', 'actions', 'contact', 'questions'):
        arr = item[field]
        assert len(arr) == 24
        assert all(isinstance(arr[i], str) and arr[i].strip() for i in range(24)), f'Empty slot in {iid}.{field}'
        assert '(Bengali)' not in arr[4]
        assert all(arr[i] != arr[1] for i in range(4, 24)), f'Hindi clone in {iid}.{field}'
    assert len(item['steps']) == 3 and all(len(s) == 24 for s in item['steps'])
    assert all(s[i].strip() for s in item['steps'] for i in range(24))
    assert len(item['checklist']) == 3 and all(len(c) == 24 for c in item['checklist'])
    assert all(c[i].strip() for c in item['checklist'] for i in range(24))
    assert len(item['related']) >= 2

# 2. Multi-vector facet construction, Issue #4 trusted bypass, and strict user guard preservation
facets = retrieval.build_multivector_texts(app.ROWS, app.ACTIONS)
assert len(facets) == 28
assert all(set(f.keys()) == {'id', 'en', 'indic', 'cues'} for f in facets)
f4 = next(f for f in facets if f['id'] == '4')
assert '18' in f4['indic'] and '१८' in f4['indic']
assert f4['indic'] in app.TRUSTED_FACETS

with patch.object(app, 'LIVE', True), patch.object(app, 'KEY', 'test_dummy_key'), patch.object(app, 'request_vector', return_value=[0.1] * 2048):
    # Trusted Issue #4 facet (>2 digits) must succeed
    vec4 = app.embed(f4['indic'], 'Guide facet', trusted=True)
    assert len(vec4) == 2048
    # Untrusted user input with >2 digits or phone numbers MUST still be rejected
    try:
        app.embed('My mobile is 9876543210', 'Search query', trusted=False)
        raise AssertionError('Expected ValueError for untrusted user PII')
    except ValueError:
        pass

def fake_embed(text, stage='', trusted=False):
    vec = [0.0] * 2048
    for idx, f in enumerate(facets):
        if text in (f['en'], f['indic'], f['cues']):
            vec[idx] = 1.0
            return vec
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
cache.put('k3', [3.0])
assert cache.get('k2') is None
assert cache.stats()['hits'] == 1 and cache.stats()['misses'] == 2

th = retrieval.parse_thresholds({'clarifyBelow': 0.70, 'marginGap': 0.05})
dec, reason = retrieval.decision_with_reason('My account is frozen', [('12', 0.65), ('6', 0.50)], True, app.PATTERNS, th)
assert dec == 'clarify' and reason == 'below_clarify_threshold'
dec2, reason2 = retrieval.decision_with_reason('My account is frozen', [('12', 0.75), ('6', 0.50)], True, app.PATTERNS, th)
assert dec2 == 'match' and reason2 == 'confident_match'

# 4. Language detection regressions (danda punctuation, Ol Chiki, Meetei Mayek, Hinglish vs English)
assert retrieval.detect_language('আমার ব্যাংক অ্যাকাউন্টটি ফ্রিজ করা হয়েছে।') == 4
assert retrieval.detect_language('মোৰ বেংক একাউণ্ট বন্ধ হৈছে।') == 11
assert retrieval.detect_language('ᱤᱧᱟᱜ ᱵᱮᱸᱠ ᱠᱷᱟᱛᱟ ᱵᱚᱱᱫᱚ ᱟᱠᱟᱱᱟ') == 22
assert retrieval.detect_language('ঐগী বেঙ্ক একাউন্ট থিংজিল্লে') == 19
assert retrieval.detect_language('mera bank account freeze ho gaya hai') == 23
assert retrieval.detect_language('My scholarship bank account is frozen') == 0

# 5. Real V3 & V6.2 evaluation analytics & cross-language consistency
p_v3 = json.loads((ROOT / 'evaluation' / 'param2.json').read_text(encoding='utf8'))
k_v3 = json.loads((ROOT / 'evaluation' / 'keyword.json').read_text(encoding='utf8'))
ana_p = retrieval.compute_eval_analytics(p_v3, app.ROWS)
ana_k = retrieval.compute_eval_analytics(k_v3, app.ROWS)
assert ana_p['mrr'] > ana_k['mrr'] > 0.5
assert sum(sum(row_dict.values()) for row_dict in ana_p['destConfusion'].values()) == 240
cl_p = retrieval.cross_language_consistency(p_v3['results'], app.ROWS)
assert cl_p['issuesEvaluated'] == 28 and cl_p['unanimousTop1'] > 0

v62_sum = json.loads((ROOT / 'evaluation' / 'v6_2' / 'summary.json').read_text(encoding='utf8'))
assert v62_sum['methods']['param2_single']['hits']['top1'] == 213
v62_cl = json.loads((ROOT / 'evaluation' / 'v6_2' / 'crosslang_672.json').read_text(encoding='utf8'))
assert v62_cl['total'] == 672 and v62_cl['failedCount'] == 0

# 6. Page generation, offline preview, PWA assets, and HTTP handler regression tests
offline_html = app.page(True)
assert b'HaqSetu Pocket Pass' in offline_html
assert b'HAQSETU_I18N' in offline_html
assert b'uiTranslations' in offline_html
assert b'v62' in offline_html
assert b'param2_single' in offline_html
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

        # Relevant query -> match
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

        # Unrelated queries -> outside (zero false scholarship recommendations)
        for unrelated in ('How many planets orbit the sun?', 'How can I learn to play guitar?', 'Best biryani recipe'):
            u_req = urllib.request.Request(
                f'http://127.0.0.1:{port}/search',
                data=json.dumps({'q': unrelated}).encode(),
                headers={'Content-Type': 'application/json'}
            )
            with urllib.request.urlopen(u_req, timeout=5) as r:
                u_res = json.load(r)
                assert u_res['decision'] == 'outside', f'Expected outside for {unrelated!r}, got {u_res}'

        # Counters accept lang-0..lang-23 and reject lang-24
        for li in (0, 4, 19, 22, 23):
            ev_req = urllib.request.Request(
                f'http://127.0.0.1:{port}/event',
                data=json.dumps({'event': f'lang-{li}'}).encode(),
                headers={'Content-Type': 'application/json'}
            )
            with urllib.request.urlopen(ev_req, timeout=5) as r:
                assert json.load(r)[f'lang-{li}'] == 1

        try:
            bad_req = urllib.request.Request(
                f'http://127.0.0.1:{port}/event',
                data=json.dumps({'event': 'lang-24'}).encode(),
                headers={'Content-Type': 'application/json'}
            )
            urllib.request.urlopen(bad_req, timeout=5)
            raise AssertionError('Expected HTTP 400 for lang-24')
        except urllib.error.HTTPError as exc:
            assert exc.code == 400
    finally:
        srv.shutdown()
        srv.server_close()

print('V6.2 unit, 24-lang compiled localization, V6.2 benchmark bundle, trusted multi-vector, detection, offline scope, counters, and HTTP handler tests passed')
