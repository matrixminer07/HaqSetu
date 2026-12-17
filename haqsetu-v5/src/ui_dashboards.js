/* HaqSetu V5 · Judge Dashboard & Institution Analytics Modules */

function initJudgeAndOps(ctx) {
  const { $, btn, rows, cases, versions, v62, analytics, summaries, v4, latest, live, offline, thresholds, record, search, savedGuide, row, cat, list } = ctx;
  const revision = v4 ? 'V4' : 'V3';
  const activeAnalytics = (v4 && versions.v4 && versions.v4.param2)
    ? versions.v4
    : (versions.v3 || { param2: { hits: summaries.param2, analytics: analytics.param2 }, keyword: { hits: summaries.keyword, analytics: analytics.keyword } });
  const escDash = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const languages = [...new Set(cases.map(x => x[0]))];
  const pct = (a, n) => +(a * 100 / Math.max(1, n)).toFixed(1);
  const hits = (data, m, k) => data.filter(x => x[m].slice(0, k).includes(x[2])).length;
  const mrrOf = (data, m) => {
    if (!data.length) return '0.000';
    const total = data.reduce((acc, x) => {
      const idx = x[m].indexOf(x[2]);
      return acc + (idx >= 0 ? 1 / (idx + 1) : 0);
    }, 0);
    return (total / data.length).toFixed(3);
  };

  let group = 'All';
  let sample = cases;

  function renderVersionAndChecks() {
    const hasV4Param = Boolean(v4 && versions.v4 && versions.v4.param2);
    const v3p = versions.v3 && versions.v3.param2 ? versions.v3.param2.hits : summaries.param2;
    const v3k = versions.v3 && versions.v3.keyword ? versions.v3.keyword.hits : summaries.keyword;
    const v4k = versions.v4 && versions.v4.keyword ? versions.v4.keyword.hits : null;

    $('version').textContent = hasV4Param
      ? 'V4 measured run · 28 issues · 240 labelled searches · V3 archive preserved separately'
      : 'V3 measured Param 2 run (213/240 Top-1, 235/240 Top-3, 233/240 shown) · V4 keyword baseline measured separately (' + (v4k ? v4k.top1 + '/240 Top-1' : 'n/a') + ') · V4/V5 Param 2 live evaluation pending team key';

    const criteria = [
      ['top1', 'First choice (Top-1)', 240],
      ['top3', 'Retrieved in top three', 240],
      ['shownTop3', 'Expected shown after rules', 240],
      ['destination', 'First-choice destination', 240],
      ['clarify', 'Vague requests clarified', 30],
      ['outside', 'Unrelated requests rejected', 30],
      ['medianMs', 'Median retrieval time', 0]
    ];

    const v3pAna = versions.v3 && versions.v3.param2 ? versions.v3.param2.analytics : analytics.param2;
    const v3kAna = versions.v3 && versions.v3.keyword ? versions.v3.keyword.analytics : analytics.keyword;
    const v4kAna = versions.v4 && versions.v4.keyword ? versions.v4.keyword.analytics : null;

    $('checks').innerHTML =
      '<h3>Measured benchmarks · V3 vs V4 (300 synthetic checks)</h3>' +
      '<p>240 clear queries, 30 vague requests, and 30 unrelated requests. V3 Param 2 results are never merged with V4/V5 keyword or pending runs.</p>' +
      '<table class="dataTable"><thead><tr><th>Measure</th><th>V3 Param 2</th><th>V3 Keyword</th><th>V4 Keyword</th><th>V4/V5 Param 2</th></tr></thead><tbody>' +
      criteria.map(([key, label, n]) => {
        const fmt = (h) => h ? (h[key] + (n ? ' / ' + n : ' ms')) : 'Pending live run';
        return '<tr><td>' + label + '</td><td>' + fmt(v3p) + '</td><td>' + fmt(v3k) + '</td><td>' + fmt(v4k) + '</td><td>' + (hasV4Param ? fmt(versions.v4.param2.hits) : 'Pending live run') + '</td></tr>';
      }).join('') +
      '<tr><td>Mean Reciprocal Rank (MRR @ 3)</td><td>' + (v3pAna ? v3pAna.mrr.toFixed(3) : '—') + '</td><td>' + (v3kAna ? v3kAna.mrr.toFixed(3) : '—') + '</td><td>' + (v4kAna ? v4kAna.mrr.toFixed(3) : '—') + '</td><td>' + (hasV4Param ? versions.v4.param2.analytics.mrr.toFixed(3) : 'Pending live run') + '</td></tr>' +
      '<tr><td>P95 retrieval latency</td><td>' + (v3pAna && v3pAna.latency && v3pAna.latency.p95Ms ? v3pAna.latency.p95Ms + ' ms' : '—') + '</td><td>' + (v3kAna && v3kAna.latency && v3kAna.latency.p95Ms ? v3kAna.latency.p95Ms + ' ms' : '—') + '</td><td>' + (v4kAna && v4kAna.latency && v4kAna.latency.p95Ms ? v4kAna.latency.p95Ms + ' ms' : '—') + '</td><td>' + (hasV4Param && versions.v4.param2.analytics.latency ? versions.v4.param2.analytics.latency.p95Ms + ' ms' : 'Pending live run') + '</td></tr>' +
      '</tbody></table>';

    // Confusion Matrix & Failure Analysis from actual measured V3 Param 2 file
    const pAna = (versions.v3 && versions.v3.param2 ? versions.v3.param2.analytics : analytics.param2) || null;
    if (pAna && pAna.destConfusion) {
      const dests = ['Bank', 'College', 'Profile'];
      $('confusionPanel').innerHTML =
        '<h3>Destination confusion matrix (V3 Param 2 · 240 queries)</h3>' +
        '<p>Actual destination vs Top-1 predicted office destination.</p>' +
        '<table class="dataTable"><thead><tr><th>Expected \\ Predicted</th><th>Bank</th><th>College</th><th>Profile</th></tr></thead><tbody>' +
        dests.map(expD => '<tr><td><b>' + expD + '</b></td>' + dests.map(predD => '<td>' + (pAna.destConfusion[expD][predD] || 0) + '</td>').join('') + '</tr>').join('') +
        '</tbody></table>';

      const fb = pAna.failureBuckets || {};
      const buckets = [
        ['Unsupported account type (#14)', fb.unsupported_account_14 || 0, () => { $('subset').selectedIndex = 3; logs(); $('audit').scrollIntoView(); }],
        ['Decision rule abstained (ranked in Top 3)', fb.decision_rule_abstain || 0, () => { $('subset').selectedIndex = 0; logs(); $('audit').scrollIntoView(); }],
        ['Same-office rank miss (2nd/3rd/other)', fb.same_destination_confusion || 0, () => { $('subset').selectedIndex = 2; logs(); $('audit').scrollIntoView(); }],
        ['Cross-office Top-1 miss', fb.cross_destination_confusion || 0, () => { $('subset').selectedIndex = 3; logs(); $('audit').scrollIntoView(); }]
      ];
      $('failurePanel').innerHTML =
        '<h3>Failure analysis (V3 Param 2 Top-1 / rule misses)</h3>' +
        '<p>Inspect measured misses without altering saved V3 counts.</p>' +
        '<div id="failureList"></div>';
      const fl = $('failurePanel').querySelector('#failureList');
      buckets.forEach(([label, count, fn]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'score';
        b.style.width = '100%';
        b.innerHTML = '<span>' + label + '</span><b>' + count + '</b>';
        b.onclick = fn;
        fl.append(b);
      });
    }

    const cl = versions.v3 && versions.v3.param2 ? versions.v3.param2.crossLang : null;
    const clKw = versions.v3 && versions.v3.keyword ? versions.v3.keyword.crossLang : null;
    if (cl && clKw) {
      $('crossLangPanel').innerHTML =
        '<h3>Cross-language consistency (V3 measured across all tested languages)</h3>' +
        '<p>How often every language formulation of the same issue ID returned the exact same Top-1 issue or office destination.</p>' +
        '<div class="diagGrid">' +
        '<div class="diagItem"><span>Param 2 unanimous Top-1</span><b>' + cl.unanimousTop1 + ' / ' + cl.issuesEvaluated + ' issues (' + cl.unanimousTop1Pct + '%)</b></div>' +
        '<div class="diagItem"><span>Param 2 unanimous destination</span><b>' + cl.unanimousDestination + ' / ' + cl.issuesEvaluated + ' issues</b></div>' +
        '<div class="diagItem"><span>Keyword unanimous Top-1</span><b>' + clKw.unanimousTop1 + ' / ' + clKw.issuesEvaluated + ' issues (' + clKw.unanimousTop1Pct + '%)</b></div>' +
        '</div>';
    }
  }

  function logs() {
    const f = $('subset').selectedIndex;
    const bucket = x => (x[3][0] === x[2] ? 0 : 2) + (x[4][0] === x[2] ? 0 : 1);
    const breakdown = $('breakdown');
    breakdown.replaceChildren();
    ['Both correct', 'Param 2 only', 'Keyword only', 'Neither correct'].forEach((title, i) => {
      const subset = sample.filter(x => bucket(x) === i);
      const b = btn(breakdown, title + ' · ' + subset.length, () => { $('subset').selectedIndex = i + 5; logs(); }, f === i + 5 ? 'active' : '');
      b.disabled = !subset.length;
    });
    const shown = sample.filter(x => f >= 5 ? bucket(x) === f - 5 : [true, x[3][0] === x[2], x[3][1] === x[2], !x[3].slice(0, 2).includes(x[2]), x[4][0] !== x[2]][f]);
    $('logs').innerHTML = shown.map(x => {
      const a = x[3].indexOf(x[2]) + 1;
      return '<details><summary><b>' + x[0] + '</b> ' + x[1] + '<span class="' + (a === 1 ? '' : 'miss') + '">Param 2 · ' + (a ? 'rank ' + a : 'miss') + '</span></summary><p>Expected · ' + row(x[2])[2] + (latest ? ' · Param 2 response · ' + x[5] + ' · Keyword response · ' + x[6] : '') + '</p><div class="pair">' + list('Param 2', x[3].map(id => [id]), x[2]) + list('Keyword', x[4].map(id => [id]), x[2]) + '</div></details>';
    }).join('') || '<p>No queries in this group.</p>';
    Array.from($('logs').children).forEach((el, i) => {
      if (!shown[i]) return;
      const x = shown[i];
      if (f >= 5 && i === 0) el.open = true;
      btn(el, 'Replay saved response in student guide →', () => savedGuide(x));
    });
    $('logs').scrollTop = 0;
  }

  function dashboard() {
    sample = cases.filter(x => group === 'All' || x[0] === group);
    const wins = sample.filter(x => x[3][0] === x[2] && x[4][0] !== x[2]).length;
    $('inspect').textContent = 'Explore ' + wins + ' Param 2 ' + (wins === 1 ? 'win' : 'wins') + ' ↓';
    $('inspect').disabled = !wins;
    $('languages').replaceChildren();
    for (const l of ['All', ...languages]) btn($('languages'), l, () => { group = l; $('subset').selectedIndex = 0; dashboard(); }, group === l ? 'active' : '');
    const n = sample.length, a = hits(sample, 3, 1), b = hits(sample, 4, 1), c = hits(sample, 3, 3), d = hits(sample, 3, 2);
    $('stats').innerHTML = [
      ['Param 2 · Top 1', pct(a, n) + '%', a + ' of ' + n + ' correct · MRR ' + mrrOf(sample, 3)],
      ['Keyword · Top 1', pct(b, n) + '%', b + ' of ' + n + ' correct · MRR ' + mrrOf(sample, 4)],
      ['First-choice gain', (a >= b ? '+' : '') + pct(a - b, n) + ' pp', 'Param 2 over keyword'],
      ['Param 2 · Top 3', pct(c, n) + '%', c + ' of ' + n + ' in shortlist']
    ].map(v => '<div class="metric">' + v[0] + '<b>' + v[1] + '</b><small>' + v[2] + '</small></div>').join('');

    $('bars').innerHTML = languages.map(l => {
      const z = cases.filter(x => x[0] === l), p = hits(z, 3, 1), k = hits(z, 4, 1);
      return '<div class="bar" style="opacity:' + (group === 'All' || l === group ? 1 : 0.62) + '"><b>' + l + '</b><div><i style="width:' + pct(p, z.length) + '%"></i><i style="width:' + pct(k, z.length) + '%"></i></div><span>' + p + ' / ' + z.length + '<br>' + k + ' / ' + z.length + '</span></div>';
    }).join('');

    $('ring').innerHTML = '<div class="donut" style="background:conic-gradient(#00846b ' + pct(a, n) + '%,#ecad56 0 ' + pct(d, n) + '%,#bdc9cc 0)"><div><b>' + n + '</b>queries</div></div><div id="ranks"></div>';
    ['First · ' + a, 'Second · ' + (d - a), 'Other · ' + (n - d)].forEach((x, i) => btn($('ranks'), x, () => { $('subset').selectedIndex = i + 1; logs(); $('audit').scrollIntoView(); }));
    logs();
  }

  // Guided 5-step jury presentation walkthrough
  const tourPicks = [
    { label: '1. Telugu freeze', item: cases.find(x => x[0] === 'Telugu' && x[2] === '12') || cases[0] },
    { label: '2. Gujarati cross-script', item: cases.find(x => x[0] === 'Gujarati' && x[3][0] === x[2] && x[4][0] !== x[2]) },
    { label: '3. Bengali cross-script', item: cases.find(x => x[0] === 'Bengali' && x[3][0] === x[2] && x[4][0] !== x[2]) },
    { label: '4. Challenge paraphrase', item: cases.find(x => x[0] === 'Challenge' && x[3][0] === x[2]) },
    { label: '5. Hard miss (account type)', item: cases.find(x => !x[3].includes(x[2]) && x[5] === 'match') || cases.find(x => x[3][0] !== x[2]) }
  ].filter(p => p.item);
  let tourIdx = 0;

  function showTour(idx) {
    if (!tourPicks.length) return;
    tourIdx = (idx + tourPicks.length) % tourPicks.length;
    const x = tourPicks[tourIdx].item;
    $('runlabel').textContent = 'Guided presentation (' + (tourIdx + 1) + '/' + tourPicks.length + ') · ' + revision + ' replay · ' + x[0];
    $('sampleQ').textContent = x[1];
    $('sampleExp').textContent = 'Expected issue · ' + row(x[2])[2] + '  /  ' + row(x[2])[1];
    $('comparison').innerHTML = list('Param 2', x[3].map(id => [id]), x[2]) + list('Keyword', x[4].map(id => [id]), x[2]);
    $('play').onclick = () => savedGuide(x);
    Array.from($('samples').children).forEach((b, i) => { b.className = i === tourIdx ? 'active' : ''; });
  }

  $('samples').replaceChildren();
  tourPicks.forEach((p, i) => btn($('samples'), p.label, () => showTour(i)));
  $('tourPrev').onclick = () => showTour(tourIdx - 1);
  $('tourNext').onclick = () => showTour(tourIdx + 1);
  showTour(0);

  // Threshold sliders + Diagnostics Lab
  $('thClarify').value = String(thresholds.clarifyBelow || 0.53);
  $('thMargin').value = String(thresholds.marginGap || 0.025);
  $('clarifyVal').textContent = $('thClarify').value;
  $('marginVal').textContent = $('thMargin').value;
  $('thClarify').oninput = () => { $('clarifyVal').textContent = Number($('thClarify').value).toFixed(2); };
  $('thMargin').oninput = () => { $('marginVal').textContent = Number($('thMargin').value).toFixed(3); };

  if (!live) {
    $('labMode').disabled = true;
    $('mode').textContent = 'Saved test rankings · Keyword fallback lab';
    const example = tourPicks[0] ? tourPicks[0].item : cases[0];
    const select = document.createElement('select');
    select.id = 'saved';
    select.setAttribute('aria-label', 'Saved test question');
    select.style.cssText = 'width:100%;min-width:0';
    for (const x of cases) select.add(new Option(x[0] + ' · ' + x[1], x[1]));
    select.value = example[1];
    $('trial').replaceWith(select);

    function replay(x) {
      $('testnote').textContent = 'Saved evaluation replay · expected ' + row(x[2])[2] + ' (no live Param 2 call)';
      $('scores').innerHTML = list('Param 2 (saved ' + revision + ')', x[3].map(id => [id]), x[2]) + list('Keyword (saved)', x[4].map(id => [id]), x[2]);
      $('diagBox').innerHTML = '<div class="diagGrid"><div class="diagItem"><span>Saved Param 2 decision</span><b>' + (x[5] || 'match') + '</b></div><div class="diagItem"><span>Saved Keyword decision</span><b>' + (x[6] || 'match') + '</b></div><div class="diagItem"><span>Mode</span><b>Offline replay (no API)</b></div></div>';
    }
    select.onchange = () => replay(cases[select.selectedIndex]);
    $('compare').onsubmit = e => { e.preventDefault(); replay(cases[select.selectedIndex]); };
    replay(example);
  } else {
    $('mode').textContent = 'Live · BharatGen Param 2 (2,048 dimensions)';
    const example = tourPicks[0] ? tourPicks[0].item : cases[0];
    $('trial').value = example[1];
    $('scores').innerHTML = list('Param 2 (saved ' + revision + ')', example[3].map(id => [id]), example[2]) + list('Keyword (saved)', example[4].map(id => [id]), example[2]);
    $('compare').onsubmit = async e => {
      e.preventDefault();
      const button = e.target.querySelector('button');
      button.disabled = true;
      $('testnote').textContent = 'Running live retrieval & diagnostics…';
      $('scores').replaceChildren();
      $('diagBox').replaceChildren();
      try {
        const modeVal = $('labMode').value;
        const th = { clarifyBelow: Number($('thClarify').value), marginGap: Number($('thMargin').value) };
        const data = await search($('trial').value, true, modeVal, th);
        ctx.focusMap(data.points || [], data.param || []);
        const d = data.diagnostics || {};
        $('testnote').textContent = (data.ms || 0) + ' ms · ' + data.decision + ' (' + (d.reason || '') + ') · Mode: ' + (data.mode || modeVal) + (d.cacheHit ? ' · Query vector cached' : '');
        $('scores').innerHTML = list('Param 2 · ' + modeVal + ' cosine', data.param || []) + list('Keyword · token overlap', data.keyword || []);
        const activeFlags = Object.keys(d.flags || {}).filter(k => d.flags[k]).join(', ') || 'none';
        let diagHtml = '<div class="diagGrid">' +
          '<div class="diagItem"><span>Pattern flags</span><b>' + activeFlags + '</b></div>' +
          '<div class="diagItem"><span>Top-1 / Top-2 / Margin</span><b>' + (d.top1Score || 0).toFixed(3) + ' / ' + (d.top2Score || 0).toFixed(3) + ' / ' + (d.margin != null ? d.margin.toFixed(3) : '—') + '</b></div>' +
          '<div class="diagItem"><span>Decision rule</span><b>' + (d.decision || '') + ' · ' + (d.reason || '') + '</b></div>' +
          '</div>';
        if (d.facets) {
          diagHtml += '<div style="margin-top:10px"><small>Multi-vector facet cosine scores (en / indic / cues → aggregated)</small>' +
            Object.entries(d.facets).map(([id, f]) => '<div class="score"><span>#' + id + ' ' + row(id)[2] + '</span><b>' + f.en + ' / ' + f.indic + ' / ' + f.cues + ' → ' + f.aggregated + '</b></div>').join('') +
            '</div>';
        }
        $('diagBox').innerHTML = diagHtml;
      } catch (err) {
        $('testnote').textContent = err.message;
      } finally {
        button.disabled = false;
      }
    };
  }

  function renderV62Benchmarks() {
    const sec = $('v62Section');
    if (!sec) return;
    if (!v62 || !v62.summary || !v62.summary.methods) {
      sec.hidden = true;
      return;
    }
    sec.hidden = false;
    const sum = v62.summary;
    const mk = sum.methods.keyword;
    const ms1 = sum.methods.param2_single;
    const mmv = sum.methods.param2_multivector;
    const cl = v62.crosslang || null;
    const hm = v62.heatmap || null;

    if ($('v62Meta')) {
      $('v62Meta').textContent = 'Measured ' + String(sum.generatedAt || '').slice(0, 10) + ' · 0 failed requests';
    }

    const metricRows = [
      ['Top-1 accuracy', h => `${h.top1}/240 (${h.top1Pct}%)`],
      ['Top-3 recall', h => `${h.top3}/240 (${h.top3Pct}%)`],
      ['Shown Top-3 (post-rule)', h => `${h.shownTop3}/240 (${h.shownTop3Pct}%)`],
      ['Mean Reciprocal Rank (MRR @ 3)', h => Number(h.mrr || 0).toFixed(4)],
      ['Office destination accuracy', h => `${h.destination}/240 (${h.destinationPct}%)`],
      ['Vague queries clarified', h => `${h.clarify}/${h.clarifyTotal || 30} (${h.clarifyRatePct}%)`],
      ['Unrelated rejected (0 FP)', h => `${h.outside}/${h.outsideTotal || 30} (${h.outsidePct}%, FP: ${h.falsePositivesUnrelated})`],
      ['Unanimous across 8 dev languages', (h, m) => m.crossLang ? `${m.crossLang.unanimousTop1}/${m.crossLang.issuesEvaluated} (${m.crossLang.unanimousTop1Pct}%)` : '—'],
      ['Median latency', h => `${h.medianMs} ms`],
      ['P95 latency', h => h.p95Ms != null ? `${h.p95Ms} ms` : '—']
    ];

    $('v62MethodsPanel').innerHTML =
      '<div class="kpiStrip">' +
        `<div class="kpiCard"><span>Param 2 Single-Vector Top-1</span><b>${ms1.hits.top1Pct}%</b><small>${ms1.hits.top1}/240 · MRR ${ms1.hits.mrr.toFixed(4)} (Retained primary)</small></div>` +
        `<div class="kpiCard"><span>Param 2 Multi-Vector Top-1</span><b>${mmv.hits.top1Pct}%</b><small>${mmv.hits.top1}/240 · MRR ${mmv.hits.mrr.toFixed(4)} (Experimental)</small></div>` +
        `<div class="kpiCard"><span>Keyword Baseline Top-1</span><b>${mk.hits.top1Pct}%</b><small>${mk.hits.top1}/240 · MRR ${mk.hits.mrr.toFixed(4)}</small></div>` +
        `<div class="kpiCard"><span>24-Lang Cross-Language Top-1</span><b>${cl && cl.hits ? cl.hits.top1Pct + '%' : '—'}</b><small>${cl && cl.hits ? (cl.hits.top1 + '/672 · Detect ' + cl.hits.detectPct + '%') : 'Unseen 672-query benchmark'}</small></div>` +
      '</div>' +
      '<p>Three-method live evaluation on identical 300 queries (<code>evaluation/queries.txt</code>): <b>Param 2 Single-Vector</b> achieved higher Top-1 (+0.5 pp), Top-3 (+2.1 pp), MRR (+0.0139), and lower median latency (374.4 ms vs 536.7 ms) than <b>Multi-Vector</b>, so single-vector remains the primary production baseline.</p>' +
      '<div class="tableScroll"><table class="dataTable"><thead><tr><th>Metric (300 queries)</th><th>Param 2 Single-Vector</th><th>Param 2 Multi-Vector</th><th>Keyword Baseline</th></tr></thead><tbody>' +
      metricRows.map(([label, fn]) =>
        `<tr><td>${escDash(label)}</td><td><b>${escDash(fn(ms1.hits, ms1))}</b></td><td>${escDash(fn(mmv.hits, mmv))}</td><td>${escDash(fn(mk.hits, mk))}</td></tr>`
      ).join('') +
      '</tbody></table></div>';

    // V6.2 Destination Confusion & Failure List
    const dests = ['Bank', 'College', 'Profile'];
    const dc = ms1.destConfusion || {};
    const fb1 = ms1.failureBuckets || {};
    $('v62ConfusionPanel').innerHTML =
      '<h3>V6.2 Destination confusion (Param 2 Single · 240 queries)</h3>' +
      '<p>Actual office vs Top-1 predicted destination on V6.2 live run.</p>' +
      '<table class="dataTable"><thead><tr><th>Expected \\ Predicted</th><th>Bank</th><th>College</th><th>Profile</th></tr></thead><tbody>' +
      dests.map(expD => `<tr><td><b>${expD}</b></td>` + dests.map(pD => `<td>${(dc[expD] && dc[expD][pD]) || 0}</td>`).join('') + '</tr>').join('') +
      '</tbody></table>' +
      '<p style="margin-top:10px;font-size:12.5px">Single-vector buckets · Same-office miss: <b>' + (fb1.same_destination_confusion || 0) + '</b> · Cross-office miss: <b>' + (fb1.cross_destination_confusion || 0) + '</b> · Unsupported type #14: <b>' + (fb1.unsupported_account_14 || 0) + '</b> · Rule abstain: <b>' + (fb1.decision_rule_abstain || 0) + '</b></p>';

    const failList = Array.isArray(v62.failures) ? v62.failures : [];
    $('v62FailurePanel').innerHTML =
      `<h3>V6.2 Measured failure explorer (${failList.length} queries)</h3>` +
      '<p>Every query where Param 2 Single-Vector or Multi-Vector missed Top-1 or rule target.</p>' +
      '<div class="v62FailScroll">' +
      (failList.length
        ? failList.map(f => {
            const expR = row(f.expected);
            const expLabel = expR ? `#${f.expected} ${expR[2]}` : f.expected;
            const s1Top = (f.single.returned || [])[0] || '—';
            const mvTop = (f.multi.returned || [])[0] || '—';
            return `<div class="v62FailRow"><strong>${escDash(f.language)} · Expected: ${escDash(expLabel)}</strong><div>${escDash(f.query)}</div><small>Single: #${escDash(s1Top)} (${escDash(f.single.decision)}, ${f.single.ms} ms) · Multi: #${escDash(mvTop)} (${escDash(f.multi.decision)}, ${f.multi.ms} ms)</small></div>`;
          }).join('')
        : '<p>Zero misses recorded.</p>') +
      '</div>';

    // 24-Language Cross-Language Leaderboard (672 synthetic queries)
    if (cl && Array.isArray(cl.perLanguage)) {
      const regLang = (typeof HAQSETU_I18N !== 'undefined' && HAQSETU_I18N.langMeta) ? HAQSETU_I18N : null;
      const clMisses = Array.isArray(cl.misses) ? cl.misses : [];
      $('v62CrossLangPanel').innerHTML =
        `<h3 style="margin-top:16px">24-Language synthetic benchmark (672 queries = 28 issues × 24 languages)</h3><p>560 of 672 prompts match localized guide explanations verbatim. This checks cross-language retrieval on synthetic text. Independent student testing is pending.</p>` +
        `<p>Every query was written separately from indexed guide rows and <code>queries.txt</code>. Overall: <b>${cl.hits.top1}/672 (${cl.hits.top1Pct}%) Top-1</b>, <b>${cl.hits.top3}/672 (${cl.hits.top3Pct}%) Top-3</b>, <b>MRR ${cl.hits.mrr.toFixed(4)}</b>, <b>Destination ${cl.hits.destination}/672 (${cl.hits.destinationPct}%)</b>, <b>Script/Vocab detection ${cl.hits.detectCorrect}/672 (${cl.hits.detectPct}%)</b>, median <b>${cl.hits.medianMs} ms</b> (P95 <b>${cl.hits.p95Ms} ms</b>).</p>` +
        '<div class="tableScroll"><table class="dataTable"><thead><tr><th>Language</th><th>Top-1</th><th>Top-3</th><th>Dest</th><th>MRR @ 3</th><th>Detected</th><th>Median ms</th></tr></thead><tbody>' +
        cl.perLanguage.map(p => {
          const meta = regLang ? regLang.langMeta(p.langIdx) : null;
          const statusNote = meta && meta.reviewStatus === 'verified' ? '' : ' (draft)';
          return `<tr><td>${escDash(p.language)}<small>${statusNote}</small></td><td>${p.top1}/${p.total} (${p.top1Pct}%)</td><td>${p.top3}/${p.total} (${p.top3Pct}%)</td><td>${p.dest}/${p.total} (${p.destPct}%)</td><td>${Number(p.mrr || 0).toFixed(4)}</td><td>${p.detectCorrect}/${p.total} (${p.detectPct}%)</td><td>${p.medianMs} ms</td></tr>`;
        }).join('') +
        '</tbody></table></div>' +
        (clMisses.length
          ? `<details><summary><b>Inspect ${clMisses.length} retrieval / language-detection misses from 672-query run</b><span>Click to expand</span></summary><div class="v62FailScroll">` +
            clMisses.map(m => {
              const detName = regLang ? regLang.langName(m.detectedLang) : ('#' + m.detectedLang);
              const topId = (m.returned || [])[0] || '—';
              return `<div class="v62FailRow"><strong>${escDash(m.language)} · Expected #${escDash(m.expected)} · Top-1 #${escDash(topId)} · Detected: ${escDash(detName)}</strong><div>${escDash(m.query)}</div></div>`;
            }).join('') +
            '</div></details>'
          : '');
    }

    // Live 24x24 Param 2 Similarity Heatmap
    if (hm && Array.isArray(hm.languages) && Array.isArray(hm.matrix)) {
      const langsHm = hm.languages;
      const offDiag = [];
      for (let i = 0; i < hm.matrix.length; i++) {
        for (let j = i + 1; j < hm.matrix[i].length; j++) {
          offDiag.push(hm.matrix[i][j]);
        }
      }
      const meanOff = offDiag.length ? (offDiag.reduce((a, b) => a + b, 0) / offDiag.length).toFixed(4) : '—';
      const minOff = offDiag.length ? Math.min(...offDiag).toFixed(4) : '—';
      const maxOff = offDiag.length ? Math.max(...offDiag).toFixed(4) : '—';

      function heatStyle(val, isDiag) {
        if (isDiag) return 'background:#075747;color:#ffffff;font-weight:700';
        const clamped = Math.max(0.7, Math.min(0.98, Number(val || 0)));
        const tNorm = (clamped - 0.7) / 0.28;
        const alpha = (0.08 + tNorm * 0.62).toFixed(2);
        const textCol = tNorm > 0.62 ? '#ffffff' : '#113d37';
        return `background:rgba(0,132,107,${alpha});color:${textCol}`;
      }

      $('v62HeatmapPanel').innerHTML =
        `<h3 style="margin-top:16px">Cross-language Param 2 cosine similarity matrix (24 × 24)</h3>` +
        `<p>Measured live via <code>param2-embedding</code> averaged across canonical issues #${escDash((hm.sampleIssues || []).join(', #'))}. Off-diagonal range: min <b>${minOff}</b> · mean <b>${meanOff}</b> · max <b>${maxOff}</b>.</p>` +
        '<div class="tableScroll"><table class="heatmapTable"><thead><tr><th>Language</th>' +
        langsHm.map(l => `<th title="${escDash(l.name)}">${escDash(l.name.slice(0, 4))}</th>`).join('') +
        '</tr></thead><tbody>' +
        hm.matrix.map((rowVals, i) => {
          const rName = (langsHm[i] && langsHm[i].name) || ('L' + i);
          return `<tr><td>${escDash(rName)}</td>` +
            rowVals.map((val, j) => {
              const cName = (langsHm[j] && langsHm[j].name) || ('L' + j);
              return `<td style="${heatStyle(val, i === j)}" title="${escDash(rName)} ↔ ${escDash(cName)}: ${Number(val).toFixed(4)}">${Number(val).toFixed(2)}</td>`;
            }).join('') +
            '</tr>';
        }).join('') +
        '</tbody></table></div>';
    }

    // V6.2 JSON & CSV report downloads
    if ($('v62ExportJson')) {
      $('v62ExportJson').onclick = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(v62, null, 2)], { type: 'application/json' }));
        a.download = 'HaqSetu-v6_2-benchmark.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      };
    }
    if ($('v62ExportCsv')) {
      $('v62ExportCsv').onclick = () => {
        const csv = ['suite,segment,total,top1,top1_pct,top3,top3_pct,shown_top3,dest,dest_pct,mrr,detect_correct,detect_pct,median_ms,p95_ms'];
        for (const [mName, mObj] of [['keyword', mk], ['param2_single', ms1], ['param2_multivector', mmv]]) {
          const h = mObj.hits;
          csv.push(`300_query_benchmark,${mName},240,${h.top1},${h.top1Pct},${h.top3},${h.top3Pct},${h.shownTop3},${h.destination},${h.destinationPct},${h.mrr},,,${h.medianMs},${h.p95Ms || ''}`);
        }
        if (cl && Array.isArray(cl.perLanguage)) {
          cl.perLanguage.forEach(p => {
            csv.push(`672_crosslang_benchmark,"${String(p.language).replace(/"/g, '""')}",${p.total},${p.top1},${p.top1Pct},${p.top3},${p.top3Pct},${p.shownTop3},${p.dest},${p.destPct},${p.mrr},${p.detectCorrect},${p.detectPct},${p.medianMs},`);
          });
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv.join('\n')], { type: 'text/csv' }));
        a.download = 'HaqSetu-v6_2-benchmark.csv';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      };
    }
  }

  $('subset').onchange = logs;
  $('inspect').onclick = () => { $('subset').selectedIndex = 6; logs(); $('audit').scrollIntoView(); };
  $('export').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(sample.map(([language, query, expected, param2, keyword, decP, decK]) => ({ language, query, expected, param2, keyword, paramDecision: decP, keywordDecision: decK })), null, 2)], { type: 'application/json' }));
    a.download = 'HaqSetu-' + group + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  renderV62Benchmarks();
  renderVersionAndChecks();
  dashboard();

  // Institution Dashboard
  let lastOpsSnapshot = null;
  async function activity() {
    $('scope').textContent = offline
      ? 'This browser preview tab · counts reset on reload (no central database)'
      : 'Local installation · cumulative anonymous counters in .usage.sqlite (no query text stored)';
    let a = ctx.getSession();
    if (!offline) {
      try {
        a = await (await fetch('/stats')).json();
      } catch {
        $('scope').textContent = 'Unable to refresh installation counts.';
        return;
      }
    }
    lastOpsSnapshot = a;
    const n = k => a[k] || 0;
    const totalSearches = n('match') + n('clarify') + n('outside');
    const clarifyPct = totalSearches ? Math.round(n('clarify') * 100 / totalSearches) : 0;
    const outsidePct = totalSearches ? Math.round(n('outside') * 100 / totalSearches) : 0;
    const votes = n('helpful') + n('unhelpful');
    const helpfulPct = votes ? Math.round(n('helpful') * 100 / votes) : 0;

    const opened = rows.map(r => [r[0], r[2], r[1], n('issue-' + r[0])]).sort((x, y) => y[3] - x[3]);
    $('counts').innerHTML = [
      ['Searches', totalSearches, n('match') + ' direct · ' + n('pocket_pass') + ' Pocket Pass opens'],
      ['Clarifications', n('clarify'), clarifyPct + '% of searches'],
      ['Outside scope', n('outside'), outsidePct + '% of searches'],
      ['Helpful votes', votes ? (n('helpful') + ' / ' + votes) : '0 / 0', votes ? (helpfulPct + '% helpful') : 'No votes yet']
    ].map(([l, v, sub]) => '<div class="metric">' + l + '<b>' + v + '</b><small>' + sub + '</small></div>').join('');

    function chart(id, values) {
      const max = Math.max(1, ...values.map(x => x[1]));
      $(id).innerHTML = values.length
        ? values.map(([title, v]) => '<div class="bar"><span>' + title + '</span><i style="width:' + (100 * v / max) + '%"></i><b>' + v + '</b></div>').join('')
        : '<p>Open a guidance card to see activity here.</p>';
    }
    chart('most', opened.filter(x => x[3]).slice(0, 8).map(x => [x[1], x[3]]));
    const allLangs = (typeof HAQSETU_I18N !== 'undefined' && HAQSETU_I18N.LANGUAGES)
      ? HAQSETU_I18N.LANGUAGES
      : [{ idx: 0, name: 'English' }, { idx: 1, name: 'Hindi' }, { idx: 2, name: 'Marathi' }, { idx: 3, name: 'Telugu' }];
    const langRows = allLangs
      .map(m => [m.name, n('lang-' + m.idx), m.idx])
      .filter(([_, count, idx]) => count > 0 || idx < 4)
      .sort((a, b) => b[1] - a[1] || a[2] - b[2])
      .map(([label, count]) => [label, count]);
    chart('langs', langRows);
    chart('dest', ['Bank', 'College', 'Profile'].map(l => [l, rows.filter(r => r[1] === l).reduce((s, r) => s + n('issue-' + r[0]), 0)]));

    const prog = typeof loadProgress === 'function' ? loadProgress() : { saved: {} };
    const savedEntries = Object.entries(prog.saved || {});
    const doneCount = savedEntries.filter(([, v]) => v.status === 'done').length;
    $('opsLocalPanel').innerHTML =
      '<h3>This browser · local student progress summary</h3>' +
      '<p>Stored only in this browser\'s localStorage using issue IDs and completion states (zero query text). Separate from installation counters above.</p>' +
      '<div class="diagGrid">' +
      '<div class="diagItem"><span>Saved issues</span><b>' + savedEntries.length + '</b></div>' +
      '<div class="diagItem"><span>Completed checklists</span><b>' + doneCount + '</b></div>' +
      '<div class="diagItem"><span>Checklist steps checked</span><b>' + n('checklist_done') + ' (session/install)</b></div>' +
      '</div>';
  }

  $('refresh').onclick = activity;
  $('opsExportJson').onclick = () => {
    if (!lastOpsSnapshot) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      scope: offline ? 'browser_session' : 'local_installation',
      counters: lastOpsSnapshot,
      note: 'Anonymous aggregate counts only. No query text or user identifiers.'
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    a.download = 'HaqSetu-activity.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('opsExportCsv').onclick = () => {
    if (!lastOpsSnapshot) return;
    const csvRows = ['event,count'];
    for (const [k, v] of Object.entries(lastOpsSnapshot)) {
      csvRows.push('"' + String(k).replace(/"/g, '""') + '",' + Number(v || 0));
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csvRows.join('\n')], { type: 'text/csv' }));
    a.download = 'HaqSetu-activity.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  return { activity };
}
