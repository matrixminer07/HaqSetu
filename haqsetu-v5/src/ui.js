if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function () { this.textContent = ''; };
const { v4, patterns, rows, cases, actions, v5, thresholds, analytics, versions, live, offline, latest, summaries, refs } = /*DATA*/null;
const $ = id => document.getElementById(id);
const row = id => rows.find(r => r[0] === id);
const v5IssueOf = id => (v5 && v5.issues && v5.issues[id]) ? v5.issues[id] : null;
const source = 'https://mahadbt.maharashtra.gov.in/Grievance/Faqdetails';

function btn(parent, label, fn, cls = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.className = cls;
  b.onclick = fn;
  parent.append(b);
  return b;
}

// Original bridge illustration geometry
for (let i = 0; i < 44; i++) {
  const h = 12 + (i * 17) % 49;
  $('city').innerHTML += '<rect x="' + (99 + i * 12) + '" y="' + (216 - h) + '" width="11" height="' + h + '"/>';
}
for (const x of [213, 463]) {
  for (let i = -9; i <= 9; i++) {
    $('wires').innerHTML += '<path d="M' + x + ' ' + (62 + (9 - Math.abs(i)) * 6) + 'L' + (x + i * 13) + ' 196"/>';
  }
}

const LANGUAGES = (typeof HAQSETU_I18N !== 'undefined' && HAQSETU_I18N.LANGUAGES)
  ? HAQSETU_I18N.LANGUAGES
  : [
      { idx: 0, code: 'en', name: 'English', native: 'English', rtl: false, coverage: 'full' },
      { idx: 1, code: 'hi', name: 'Hindi', native: 'हिन्दी', rtl: false, coverage: 'full' },
      { idx: 2, code: 'mr', name: 'Marathi', native: 'मराठी', rtl: false, coverage: 'full' },
      { idx: 3, code: 'te', name: 'Telugu', native: 'తెలుగు', rtl: false, coverage: 'full' }
    ];

let lang = parseInt(localStorage.getItem('haqsetu_lang') || '0', 10);
if (isNaN(lang) || lang < 0 || lang >= LANGUAGES.length) lang = 0;
let manualLangOverride = localStorage.getItem('haqsetu_lang_manual') === '1';
let langFallbackUsed = false;
let v6 = null;

window.addEventListener('DOMContentLoaded', () => {
  const sel = document.getElementById('lang');
  if (sel) {
    sel.selectedIndex = lang;
    document.documentElement.dir = LANGUAGES[lang].rtl ? 'rtl' : 'ltr';
    document.documentElement.lang = LANGUAGES[lang].code;
  }
});

let filter = 0; // 0=All, 1=Bank, 2=College, 3=Profile, 4=Saved
let groupFilter = ''; // '' or 'aadhaar'|'account'|'college'|'profile'
let chosen = null;
let last = null;
let pocketOpen = false;
let currentStep = 1;
let session = {};
let replayMode = false;

const pickLocalized = arr => {
  if (typeof HAQSETU_I18N !== 'undefined' && HAQSETU_I18N.pick) {
    const res = HAQSETU_I18N.pick(arr, lang, () => { langFallbackUsed = true; });
    return res.text;
  }
  const candidate = Array.isArray(arr) ? arr[lang] : '';
  if (typeof candidate === 'string' && candidate.trim()) return candidate;
  if (lang !== 0 && Array.isArray(arr) && arr[0]) langFallbackUsed = true;
  return (Array.isArray(arr) && arr[0]) ? arr[0] : '';
};

const t = (...args) => {
  const arr = Array.isArray(args[0]) ? args[0] : args;
  return pickLocalized(arr);
};

const name = r => {
  if (!r) return '';
  const v5i = v5IssueOf(r[0]);
  if (v5i && Array.isArray(v5i.titles)) return pickLocalized(v5i.titles);
  if (Array.isArray(r[2])) return t(r[2]);
  if (lang >= 1 && lang <= 3 && r[lang + 3]) return r[lang + 3];
  if (lang !== 0) langFallbackUsed = true;
  return r[2];
};

const dest = () => [
  t(['All', 'सभी', 'सर्व', 'అన్నీ', 'সমস্ত']),
  t(['Bank', 'बैंक', 'बँक', 'బ్యాంకు', 'ব্যাংক']),
  t(['College', 'कॉलेज', 'महाविद्यालय', 'కళాశాల', 'কলেজ']),
  t(['Profile', 'प्रोफ़ाइल', 'प्रोफाइल', 'ప్రొఫైల్', 'প্রোফাইল'])
];
const cat = r => ['', 'Bank', 'College', 'Profile'].indexOf(r[1]);
const icons = [
  '',
  'M2 9L12 3 22 9ZM4 20H20M6 12V17M12 12V17M18 12V17',
  'M2 9L12 4 22 9 12 14ZM6 12V17Q12 22 18 17V12M22 9V16',
  'M16 8A4 4 0 1 1 8 8A4 4 0 1 1 16 8ZM4 21Q4 14 12 14T20 21'
];

function renderFallbackNotice() {
  let banner = $('fallbackNoticeBanner');
  const shouldShow = lang >= 4 || (langFallbackUsed && lang > 0);
  if (!shouldShow) {
    if (banner) banner.hidden = true;
    return;
  }
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'fallbackNoticeBanner';
    banner.className = 'fallbackBanner wrap noprint';
    banner.setAttribute('role', 'status');
    const guide = $('guide');
    const searchBox = $('searchBox');
    if (searchBox && searchBox.parentNode) searchBox.after(banner);
    else if (guide) guide.prepend(banner);
  }
  const msg = (typeof HAQSETU_I18N !== 'undefined' && HAQSETU_I18N.fallbackNotice)
    ? HAQSETU_I18N.fallbackNotice(lang)
    : 'Showing English fallback where translations are not yet complete.';
  banner.textContent = msg;
  banner.hidden = false;
}

function record(event) {
  if (replayMode) return;
  if (offline) {
    session[event] = (session[event] || 0) + 1;
    return;
  }
  fetch('/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }) }).catch(() => {});
}

function updateJourney(step) {
  currentStep = step;
  const labels = [
    t(['Describe problem', 'समस्या लिखें', 'समस्या लिहा', 'సమస్య రాయండి', 'সমস্যা লিখুন']),
    t(['Retrieve matches', 'विकल्प खोजें', 'पर्याय शोधा', 'ఫలితాలు చూడండి']),
    t(['Clarify ambiguity', 'संदिग्धता स्पष्ट करें', 'शंका स्पष्ट करा', 'సందేహం నివృత్తి']),
    t(['Confirm status', 'स्थिति चुनें', 'स्थिती निवडा', 'స్థితి నిర్ధారణ']),
    t(['Resolution plan', 'समाधान योजना', 'उपाय योजना', 'పరిష్కార ప్రణాళిక']),
    t(['Pocket Pass', 'Pocket Pass', 'Pocket Pass', 'Pocket Pass']),
    t(['Save & track', 'प्रगति सहेजें', 'प्रगती जतन करा', 'ప్రగతి సేవ్'])
  ];
  const bar = $('journeyBar');
  bar.replaceChildren();
  labels.forEach((lbl, idx) => {
    const n = idx + 1;
    const item = document.createElement('div');
    const prog = loadProgress();
    const hasSaved = Object.keys(prog.saved || {}).length > 0;
    const isDone = n < step || (n === 7 && hasSaved && step >= 5);
    item.className = 'journeyStep' + (n === step ? ' is-active' : isDone ? ' is-done' : '');
    if (n === step) item.setAttribute('aria-current', 'step');
    item.innerHTML = '<b>' + n + '</b><span>' + lbl + '</span>';
    bar.append(item);
  });
}

function renderSavedStrip() {
  const prog = loadProgress();
  const entries = Object.entries(prog.saved || {});
  const strip = $('savedStrip');
  const openBtn = $('openSavedBtn');
  if (!entries.length) {
    strip.hidden = true;
    openBtn.hidden = true;
    return;
  }
  openBtn.hidden = false;
  openBtn.textContent = t('Saved', 'सहेजे गए', 'जतन केलेले', 'సేవ్ చేసినవి') + ' (' + entries.length + ')';
  openBtn.onclick = () => {
    strip.hidden = !strip.hidden;
    if (!strip.hidden) strip.scrollIntoView({ block: 'nearest' });
  };

  strip.hidden = false;
  strip.replaceChildren();
  const top = document.createElement('div');
  top.className = 'line';
  const title = document.createElement('div');
  title.innerHTML = '<b>' + t('Your locally saved issues', 'स्थानीय रूप से सहेजी गई समस्याएँ', 'स्थानिक पातळीवर जतन केलेल्या समस्या', 'స్థానికంగా సేవ్ చేసిన సమస్యలు') + '</b> · <small>' + t('Stored on this device by issue ID only (no search text saved).', 'केवल समस्या ID इस डिवाइस पर सहेजे गए हैं (खोज पाठ नहीं)।', 'केवळ समस्या ID या डिव्हाइसवर जतन केले आहेत (शोध मजकूर नाही).', 'కేవలం సమస్య ID మాత్రమే ఈ పరికరంలో సేవ్ చేయబడింది (శోధన వచనం కాదు).') + '</small>';
  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.textContent = t('Clear saved', 'सहेजे हटाएँ', 'जतन काढून टाका', 'సేవ్ చేసినవి తొలగించు');
  clearBtn.onclick = () => {
    clearAllProgress();
    renderSavedStrip();
    catalog();
    if (chosen) answer(chosen, false);
  };
  top.append(title, clearBtn);

  const listRow = document.createElement('div');
  listRow.className = 'savedRow';
  entries.forEach(([id, st]) => {
    const r = row(id);
    if (!r) return;
    const doneSteps = (st.checks || []).filter(Boolean).length;
    const label = name(r) + ' · ' + (st.status === 'done'
      ? t('Done', 'पूर्ण', 'पूर्ण', 'పూర్తయింది')
      : doneSteps + '/3');
    btn(listRow, label, () => {
      replayMode = false;
      last = null;
      answer(r, true);
    }, 'savedItem');
  });
  strip.append(top, listRow);
}

function renderGroups() {
  $('catEyebrow').textContent = t('Cannot describe the portal wording?', 'पोर्टल संदेश लिखना कठिन है?', 'पोर्टल संदेश लिहिता येत नाही का?', 'పోర్టల్ సందేశం రాయడం కష్టమా?');
  $('catHeading').textContent = t('Browse by symptom category', 'समस्या श्रेणी के अनुसार चुनें', 'समस्येच्या गटानुसार निवडा', 'సమస్య వర్గం ద్వారా ఎంచుకోండి');
  $('catSub').textContent = t('Select a topic to filter the 28 MahaDBT payment issues below.', 'नीचे दी गई 28 MahaDBT समस्याओं को फ़िल्टर करने के लिए श्रेणी चुनें।', 'खालील २८ MahaDBT समस्या फिल्टर करण्यासाठी एक विषय निवडा.', 'కింద ఉన్న 28 MahaDBT సమస్యలను ఫిల్టర్ చేయడానికి అంశాన్ని ఎంచుకోండి.');

  const wrap = $('symptomGroups');
  wrap.replaceChildren();
  const groups = (v5 && v5.groups) ? v5.groups : [];
  groups.forEach(g => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'groupCard' + (groupFilter === g.id ? ' active' : '');
    b.innerHTML = '<span>' + pickLocalized(g.labels) + ' · ' + g.ids.length + '</span><small>' + pickLocalized(g.descs) + '</small>';
    b.onclick = () => {
      groupFilter = (groupFilter === g.id) ? '' : g.id;
      filter = 0;
      record('browse_category');
      renderGroups();
      catalog();
      $('catalog').scrollIntoView({ block: 'start' });
    };
    wrap.append(b);
  });
}

function tile(parent, r) {
  const b = btn(parent, '', () => {
    if (parent.id === 'items') {
      replayMode = false;
      last = null;
    }
    answer(r);
  });
  const prog = loadProgress();
  const st = prog.saved && prog.saved[r[0]];
  const stateNote = st
    ? ' · ' + (st.status === 'done'
      ? t('Completed', 'पूर्ण', 'पूर्ण', 'పూర్తయింది')
      : t('Saved', 'सहेजा गया', 'जतन केले', 'సేవ్ చేయబడింది') + ' ' + (st.checks || []).filter(Boolean).length + '/3')
    : '';
  b.innerHTML = '<span class="icon ' + r[1] + '"><svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' + icons[cat(r)] + '"/></svg></span><span>' + name(r) + '<small>' + dest()[cat(r)] + ' · MahaDBT #' + r[0] + stateNote + '</small></span>';
}

function catalog() {
  $('filters').replaceChildren();
  $('items').replaceChildren();
  const prog = loadProgress();
  dest().forEach((x, i) => btn($('filters'), x, () => {
    filter = i;
    groupFilter = '';
    renderGroups();
    catalog();
  }, (filter === i && !groupFilter) ? 'active' : ''));

  const savedCount = Object.keys(prog.saved || {}).length;
  if (savedCount) {
    btn($('filters'), t('Saved', 'सहेजे गए', 'जतन केलेले', 'సేవ్ చేసినవి') + ' (' + savedCount + ')', () => {
      filter = 4;
      groupFilter = '';
      renderGroups();
      catalog();
    }, filter === 4 ? 'active' : '');
  }

  let listRows = rows;
  if (groupFilter && v5 && v5.groups) {
    const grp = v5.groups.find(g => g.id === groupFilter);
    if (grp) listRows = rows.filter(r => grp.ids.includes(r[0]));
  } else if (filter === 4) {
    listRows = rows.filter(r => Boolean(prog.saved && prog.saved[r[0]]));
  } else if (filter > 0) {
    listRows = rows.filter(r => cat(r) === filter);
  }

  if (!listRows.length) {
    const empty = document.createElement('p');
    empty.textContent = t('No matching issues in this filter.', 'इस फ़िल्टर में कोई समस्या नहीं है।', 'या फिल्टरमध्ये कोणतीही समस्या नाही.', 'ఈ ఫిల్టర్‌లో సమస్యలు లేవు.');
    $('items').append(empty);
    return;
  }
  listRows.forEach(r => tile($('items'), r));
}

function openPocketPassFor(r) {
  pocketOpen = true;
  updateJourney(6);
  const v5i = v5IssueOf(r[0]);
  renderPocketPass({
    root: $('pocketPassRoot'),
    rowObj: r,
    v5Issue: v5i,
    refsList: refs[r[0]] || [r[0]],
    sourceUrl: source,
    studentLangInit: lang,
    t,
    recordFn: record,
    onProgressChange: () => {
      renderSavedStrip();
      catalog();
      if (chosen) answer(chosen, false);
    },
    onClose: () => {
      pocketOpen = false;
      updateJourney(5);
    }
  });
  $('pocketPassRoot').scrollIntoView({ block: 'nearest' });
}

function answer(r, scroll = true) {
  chosen = r;
  updateJourney(pocketOpen ? 6 : 5);
  const box = $('result');
  const v5i = v5IssueOf(r[0]);
  const prog = loadProgress();
  const savedEntry = prog.saved && prog.saved[r[0]];
  const checks = savedEntry ? savedEntry.checks : [false, false, false];
  const isDone = savedEntry && savedEntry.status === 'done';

  const explanationText = v5i ? pickLocalized(v5i.explanations) : ((lang >= 1 && lang <= 3 && actions[rows.indexOf(r)]) ? actions[rows.indexOf(r)][lang - 1] : r[3]);
  const contactText = v5i ? pickLocalized(v5i.contact) : dest()[cat(r)];
  const questionText = v5i ? pickLocalized(v5i.questions) : '';
  const stepsList = v5i ? v5i.steps : [];
  const checklistItems = v5i ? v5i.checklist : [];
  const relatedIds = v5i ? v5i.related : [];

  box.innerHTML =
    '<article class="panel answer">' +
    '<div class="line">' +
    '<div class="eyebrow">' + dest()[cat(r)] + ' · MahaDBT #' + refs[r[0]].join(', #') + (isDone ? ' · ' + t('Completed', 'पूर्ण', 'पूर्ण', 'పూర్తయింది') : '') + '</div>' +
    '<button class="noprint" type="button" id="back"></button>' +
    '</div>' +
    '<h2>' + name(r) + '</h2>' +
    '<p class="answerLead">' + explanationText + '</p>' +
    '<div class="resGrid">' +
    '<section class="resBlock"><h3>' + t('Numbered action plan', 'कदम-दर-कदम योजना', 'पायरी-पायरीने कृती योजना', 'దశలవారీ కార్యాచరణ ప్రణాళిక') + '</h3>' +
    '<ol class="stepList">' + stepsList.map(s => '<li>' + pickLocalized(s) + '</li>').join('') + '</ol>' +
    '<p style="margin-top:12px;font-size:13.5px"><b>' + t('Recommended contact', 'संपर्क कार्यालय', 'संपर्क कार्यालय', 'సంప్రదించాల్సిన కార్యాలయం') + ':</b> ' + contactText + '</p>' +
    '</section>' +
    '<section class="resBlock"><h3>' + t('Preparation checklist', 'तैयारी जाँच सूची', 'तयारी तपासणी यादी', 'సిద్ధత చెక్‌లిస్ట్') + '</h3>' +
    '<div class="checkList" id="resChecklist"></div>' +
    '<small>' + t('Checklist progress is saved on this device by issue ID only.', 'जाँच सूची केवल समस्या ID के रूप में इस डिवाइस पर सहेजी जाती है।', 'तपासणी प्रगती फक्त समस्या ID द्वारे या डिव्हाइसवर जतन केली जाते.', 'చెక్‌లిస్ట్ పురోగతి కేవలం సమస్య ID ద్వారా ఈ పరికరంలో సేవ్ అవుతుంది.') + '</small>' +
    '</section>' +
    '</div>' +
    '<aside class="askNext"><div class="eyebrow">' + (r[1] === 'Profile'
      ? t('Check privately', 'खुद जाँचें', 'स्वतः तपासा', 'స్వయంగా తనిఖీ చేయండి')
      : r[1] === 'Bank'
        ? t('Questions to ask your bank', 'बैंक से पूछने योग्य प्रश्न', 'बँकेत विचारण्याचे प्रश्न', 'బ్యాంకులో అడగాల్సిన ప్రశ్నలు')
        : t('Questions to ask your college', 'कॉलेज से पूछने योग्य प्रश्न', 'महाविद्यालयात विचारण्याचे प्रश्न', 'కళాశాలలో అడగాల్సిన ప్రశ్నలు')) + '</div><div>' + questionText + '</div></aside>' +
    '<div class="line">' +
    '<a href="' + source + '" target="_blank" rel="noopener">MahaDBT official FAQ · ' + r[2] + ' ↗</a>' +
    '<div class="flex noprint">' +
    '<button id="openPassBtn" type="button" class="primary"></button>' +
    '<button id="grievanceBtn" type="button"></button>' +
    '<button id="saveProgressBtn" type="button"></button>' +
    '<button id="print" type="button"></button>' +
    '</div></div>' +
    '<small>' + t('Independent civic guide. No fabricated timelines or policies. Always confirm your status on the official MahaDBT portal.', 'स्वतंत्र नागरिक मार्गदर्शक। हमेशा आधिकारिक MahaDBT पोर्टल पर स्थिति की पुष्टि करें।', 'स्वतंत्र नागरी मार्गदर्शक. नेहमी अधिकृत MahaDBT पोर्टलवर स्थिती तपासा.', 'స్వతంత్ర పౌర మార్గదర్శి. ఎల్లప్పుడూ అధికారిక MahaDBT పోర్టల్‌లో స్థితిని నిర్ధారించుకోండి.') + '</small>' +
    '</article>';

  const clBox = $('resChecklist');
  checklistItems.forEach((item, idx) => {
    const lbl = document.createElement('label');
    lbl.className = 'checkItem';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = Boolean(checks[idx]);
    cb.onchange = () => {
      setIssueCheck(r[0], idx, cb.checked);
      if (cb.checked) record('checklist_done');
      updateJourney(7);
      renderSavedStrip();
      catalog();
    };
    const sp = document.createElement('span');
    sp.textContent = pickLocalized(item);
    lbl.append(cb, sp);
    clBox.append(lbl);
  });

  if (relatedIds.length) {
    const rel = document.createElement('div');
    rel.className = 'relatedRow noprint';
    rel.innerHTML = '<h4>' + t('Not quite this? Check related statuses:', 'यदि यह सटीक नहीं है, संबंधित स्थितियाँ देखें:', 'हे नेमके नसल्यास संबंधित स्थिती पहा:', 'ఇది సరిపోకపోతే సంబంధిత స్థితులు చూడండి:') + '</h4><div class="flex" id="relBtns"></div>';
    box.firstChild.append(rel);
    const rb = rel.querySelector('#relBtns');
    relatedIds.forEach(rid => {
      const rr = row(rid);
      if (rr) btn(rb, name(rr) + ' (#' + rid + ')', () => answer(rr, true));
    });
  }

  $('openPassBtn').textContent = t('Prepare HaqSetu Pocket Pass', 'HaqSetu Pocket Pass बनाएँ', 'HaqSetu Pocket Pass तयार करा', 'HaqSetu Pocket Pass తయారు చేయండి');
  $('openPassBtn').onclick = () => openPocketPassFor(r);

  $('grievanceBtn').textContent = t('Draft grievance letter', 'शिकायत पत्र बनाएँ', 'तक्रार अर्ज लिहा', 'ఫిర్యాదు లేఖ రాయండి');
  $('grievanceBtn').onclick = () => {
    if (v6 && v6.renderGrievanceModal) v6.renderGrievanceModal(r[0]);
  };

  $('saveProgressBtn').textContent = savedEntry
    ? (isDone ? t('Marked resolved ✓', 'पूर्ण चिह्नित ✓', 'पूर्ण केले ✓', 'పూర్తయినట్లు గుర్తించబడింది ✓') : t('Mark resolved', 'पूर्ण चिह्नित करें', 'पूर्ण झाले म्हणून नोंदवा', 'పూర్తయిందని గుర్తించండి'))
    : t('Save issue locally', 'समस्या सहेजें', 'समस्या जतन करा', 'సమస్యను సేవ్ చేయండి');
  $('saveProgressBtn').onclick = () => {
    if (!savedEntry) {
      toggleIssueSaved(r[0], true);
    } else {
      setIssueStatus(r[0], isDone ? 'in_progress' : 'done');
    }
    updateJourney(7);
    renderSavedStrip();
    catalog();
    answer(r, false);
  };

  $('print').textContent = t('Print / Save PDF', 'प्रिंट / PDF', 'प्रिंट / PDF', 'ప్రింట్ / PDF');
  $('print').onclick = () => window.print();
  $('back').textContent = t('Back', 'वापस', 'मागे', 'వెనక్కి');
  $('back').onclick = () => {
    chosen = null;
    pocketOpen = false;
    $('pocketPassRoot').replaceChildren();
    if (last) matches();
    else {
      box.replaceChildren();
      updateJourney(1);
    }
  };

  // Copy & feedback controls
  if (scroll) record('issue-' + r[0]);
  const buttons = document.createElement('div');
  buttons.className = 'flex noprint vote';
  btn(buttons, t('Copy guidance', 'कॉपी करें', 'प्रत बनवा', 'కాపీ'), async () => {
    const text = name(r) + '\n' + explanationText + '\n' + stepsList.map((s, i) => (i + 1) + '. ' + pickLocalized(s)).join('\n') + '\n' + questionText + '\n' + source;
    try {
      await navigator.clipboard.writeText(text);
      buttons.firstChild.textContent = t('Copied ✓', 'कॉपी हुआ ✓', 'कॉपी झाले ✓', 'కాపీ అయింది ✓');
      setTimeout(() => { buttons.firstChild.textContent = t('Copy guidance', 'कॉपी करें', 'प्रत बनवा', 'కాపీ'); }, 2200);
    } catch {
      window.prompt('Copy guidance', text);
    }
  });
  if (!replayMode) {
    for (const v of ['helpful', 'unhelpful']) {
      btn(buttons, v === 'helpful' ? t('Helpful', 'उपयोगी', 'उपयुक्त', 'ఉపయోగకరం') : t('Not helpful', 'उपयोगी नहीं', 'उपयुक्त नाही', 'ఉపయోగం లేదు'), () => {
        record(v);
        buttons.children[1].disabled = buttons.children[2].disabled = true;
        const toast = document.createElement('span');
        toast.className = 'toast';
        toast.textContent = t('Feedback recorded', 'प्रतिक्रिया सहेजी गई', 'अभिप्राय नोंदवला', 'అభిప్రాయం నమోదైంది');
        buttons.append(toast);
      });
    }
  }
  box.firstChild.append(buttons);

  if (pocketOpen) openPocketPassFor(r);
  renderFallbackNotice();
  if (scroll) box.scrollIntoView({ block: 'nearest' });
}

function matches() {
  $('returnDemo').hidden = !replayMode;
  $('pocketPassRoot').replaceChildren();
  pocketOpen = false;
  if (last.kind) return uncertain(last.kind);

  updateJourney(4);
  const box = $('result');
  chosen = null;
  const methodBadge = last.label;
  box.innerHTML = '<section class="clarify"><h3>' + t('Which message matches your portal?', 'पोर्टल पर कौन सा संदेश है?', 'पोर्टलवर कोणता संदेश आहे?', 'పోర్టల్‌లో ఏ సందేశం ఉంది?') + '</h3><small>' + methodBadge + ' · ' + t('Confirm only if the portal wording matches.', 'सही स्थिति ही चुनें।', 'योग्य स्थितीच निवडा.', 'సరైన స్థితినే ఎంచుకోండి.') + '</small><div class="tiles" id="options"></div></section>';

  const pair = last.ids.slice(0, 2).sort().join(',');
  const prompts = {
    '3,4': t('Did the bank ask for documents because you turned 18? If so, choose Turning 18. Otherwise, check for a pending KYC notice.', 'क्या बैंक ने 18 वर्ष पूरे होने पर कागज़ माँगे हैं? अगर हाँ, तो बालिग होने का विकल्प चुनें।', '१८ वर्षे पूर्ण झाल्यामुळे बँकेने कागदपत्रे मागितली का? असल्यास सज्ञान होण्याचा पर्याय निवडा.', '18 ఏళ్లు నిండినందువల్ల బ్యాంకు పత్రాలు అడిగిందా? అయితే వయస్సుకు సంబంధించిన ఎంపికను ఎంచుకోండి.'),
    '1,12': t('Is the account permanently closed, or has the bank temporarily restricted transactions? Confirm the wording with your bank if unsure.', 'खाता हमेशा के लिए बंद है या लेनदेन पर रोक है? बैंक से पुष्टि करें।', 'खाते कायमचे बंद आहे की व्यवहारांवर निर्बंध आहेत? बँकेत खात्री करा.', 'ఖాతా శాశ్వతంగా మూసివేశారా లేక లావాదేవీలపై ఆంక్షలు ఉన్నాయా? బ్యాంకులో నిర్ధారించండి.')
  };
  if (!replayMode && flagsFor($('q').value).type) {
    updateJourney(3);
    const typeBox = document.createElement('div');
    typeBox.className = 'typeBox';
    typeBox.textContent = t('Does the portal reject the type of account (such as FD, loan, PPF, or NRI)?', 'क्या खाते का प्रकार अमान्य है (जैसे FD, लोन, PPF)?', 'खाते प्रकार अयोग्य आहे का (FD, कर्ज, PPF)?', 'ఖాతా రకం చెల్లదా (FD, రుణం, PPF)?');
    btn(typeBox, name(row('14')), () => answer(row('14')));
    $('options').before(typeBox);
  }
  if (prompts[pair]) {
    updateJourney(3);
    const note = document.createElement('p');
    note.textContent = prompts[pair];
    $('options').before(note);
  }
  last.ids.forEach(id => tile($('options'), row(id)));
  btn(box.firstChild, t('None match · browse categories', 'कोई नहीं · श्रेणियाँ देखें', 'काहीही नाही · गट पहा', 'సరిపోలలేదు · వర్గాలు చూడండి'), () => {
    last = null;
    box.replaceChildren();
    filter = 0;
    groupFilter = '';
    updateJourney(1);
    renderGroups();
    catalog();
    $('categoryWizard').scrollIntoView();
  });
  box.scrollIntoView({ block: 'nearest' });
}

function uncertain(kind) {
  const outside = kind === 'outside';
  updateJourney(3);
  $('result').innerHTML = '<section class="clarify"><h3></h3><p></p><div class="flex" id="choices"></div></section>';
  $('result').querySelector('h3').textContent = outside
    ? t('Outside MahaDBT payment scope', 'यह MahaDBT भुगतान समस्या से बाहर दिखता है', 'हे MahaDBT देयक विषयाबाहेर दिसते', 'ఇది MahaDBT చెల్లింపు పరిధిలో లేదు')
    : t('Clarify what the portal status mentions', 'स्थिति में क्या लिखा है, स्पष्ट करें', 'स्थितीत काय लिहिले आहे ते स्पष्ट करा', 'స్థితిలో ఏముందో స్పష్టం చేయండి');
  $('result').querySelector('p').textContent = outside
    ? t('HaqSetu only covers MahaDBT scholarship payment errors. If this is about a scholarship transfer, choose an office category below.', 'HaqSetu केवल MahaDBT छात्रवृत्ति भुगतान त्रुटियों के लिए है। यदि यह छात्रवृत्ति से जुड़ा है, तो नीचे श्रेणी चुनें।', 'HaqSetu फक्त MahaDBT शिष्यवृत्ती देयक त्रुटींसाठी आहे. शिष्यवृत्ती संदर्भात असल्यास खालील गट निवडा.', 'HaqSetu కేవలం MahaDBT స్కాలర్‌షిప్ చెల్లింపు లోపాల కోసమే. స్కాలర్‌షిప్ సమస్య అయితే కింది వర్గాన్ని ఎంచుకోండి.')
    : t('Choose the closest topic so we can narrow down the exact MahaDBT status.', 'सटीक MahaDBT स्थिति चुनने के लिए निकटतम विषय चुनें।', 'योग्य MahaDBT स्थिती शोधण्यासाठी जवळचा विषय निवडा.', 'ఖచ్చితమైన MahaDBT స్థితిని కనుగొనడానికి దగ్గరి అంశాన్ని ఎంచుకోండి.');

  const choices = $('choices');
  if (outside) {
    dest().forEach((s, i) => btn(choices, s, () => {
      filter = i;
      groupFilter = '';
      renderGroups();
      catalog();
      $('catalog').scrollIntoView();
    }));
  } else {
    const questionsList = [
      [t('Bank status (closed, frozen, dormant, limits)', 'बैंक स्थिति (बंद, फ्रीज, निष्क्रिय, सीमा)', 'बँक स्थिती (बंद, गोठवलेले, निष्क्रिय)', 'బ్యాంకు స్థితి (మూసివేత, స్తంభన, పరిమితి)'), ['12', '1', '6', '14', '2']],
      [t('KYC or Aadhaar / NPCI linking', 'केवाईसी या आधार / एनपीसीआई', 'केवायसी किंवा आधार / एनपीसीआय', 'కేవైసీ లేదా ఆధార్ / ఎన్‌పీసీఐ'), ['3', '4', '11', '30', '33', '59']],
      [t('Transfer status (deemed success, limits, clearing)', 'भुगतान स्थिति (सफल, सीमा, क्लियरिंग)', 'व्यवहार स्थिती (यशस्वी, मर्यादा, क्लिअरिंग)', 'చెల్లింపు స్థితి (విజయవంతం, పరిమితి)'), ['55', '7', '8', '22']],
      [t('College or student form / profile', 'कॉलेज या छात्र फॉर्म / प्रोफ़ाइल', 'कॉलेज किंवा अर्ज / प्रोफाइल', 'కళాశాల లేదా ఫారం / ప్రొఫైల్'), ['43', '51', '49', '19', '60', '26']]
    ];
    questionsList.forEach(([label, ids]) => btn(choices, label, () => {
      last = { ids, label: t('Clarified category', 'स्पष्ट की गई श्रेणी', 'स्पष्ट केलेला गट', 'స్పష్టం చేసిన వర్గం') + ' · ' + label };
      matches();
    }));
    btn(choices, t('Unsure · browse all 28 issues', 'अनिश्चित · सभी 28 देखें', 'खात्री नाही · सर्व २८ पहा', 'తెలియదు · అన్ని 28 చూడండి'), () => {
      filter = 0;
      groupFilter = '';
      renderGroups();
      catalog();
      $('catalog').scrollIntoView();
    });
  }
  if (replayMode) {
    const tag = document.createElement('small');
    tag.textContent = 'Saved evaluation example · ';
    $('result').firstChild.prepend(tag);
  }
  $('result').scrollIntoView({ block: 'nearest' });
}

function translate() {
  lang = $('lang').selectedIndex;
  if (isNaN(lang) || lang < 0 || lang >= LANGUAGES.length) lang = 0;
  langFallbackUsed = lang >= 4;
  localStorage.setItem('haqsetu_lang', lang);
  document.documentElement.dir = LANGUAGES[lang].rtl ? 'rtl' : 'ltr';
  document.documentElement.lang = LANGUAGES[lang].code;
  $('guide').lang = LANGUAGES[lang].code;
  $('gTab').textContent = t('Student guide', 'छात्र मार्गदर्शक', 'विद्यार्थी मार्गदर्शक', 'విద్యార్థి మార్గదర్శి');
  $('jTab').textContent = t('Judge dashboard', 'निर्णायक डैशबोर्ड', 'निर्णायक डॅशबोर्ड', 'న్యాయమూర్తి డాష్‌బోర్డ్');
  $('oTab').textContent = t('Institution', 'संस्थान', 'संस्था', 'సంస్థ');
  $('label').textContent = t('Maharashtra  /  MahaDBT scholarships', 'महाराष्ट्र  /  MahaDBT छात्रवृत्ति', 'महाराष्ट्र  /  MahaDBT शिष्यवृत्ती', 'మహారాష్ట్ర  /  MahaDBT స్కాలర్‌షిప్');
  $('headline').innerHTML = t('Scholarship stuck?<br><em>Find your next step.</em>', 'छात्रवृत्ति अटक गई?<br><em>अगला कदम जानें।</em>', 'शिष्यवृत्ती अडकली?<br><em>पुढील पाऊल जाणून घ्या.</em>', 'స్కాలర్‌షిప్ ఆగిందా?<br><em>తర్వాతి దశ తెలుసుకోండి.</em>');
  $('intro').textContent = t(
    'Describe the payment status in your own words, or choose a symptom category. Leave with a clear plan and a bilingual Pocket Pass.',
    'भुगतान की स्थिति अपने शब्दों में लिखें या श्रेणी चुनें। स्पष्ट योजना और द्विभाषी Pocket Pass प्राप्त करें।',
    'देयकाची स्थिती तुमच्या शब्दांत लिहा किंवा गट निवडा. स्पष्ट कृती योजना आणि द्विभाषिक Pocket Pass मिळवा.',
    'చెల్లింపు స్థితిని మీ మాటల్లో రాయండి లేదా వర్గాన్ని ఎంచుకోండి. స్పష్టమైన ప్రణాళిక మరియు ద్విభాషా Pocket Pass పొందండి.'
  );
  $('q').placeholder = t('e.g. My bank account is frozen', 'जैसे मेरा खाता फ्रीज है', 'उदा. माझे खाते गोठवले आहे', 'ఉదా. నా ఖాతా స్తంభించింది');
  $('submit').textContent = t('Find guidance', 'खोजें', 'शोधा', 'వెతకండి') + ' →';
  $('browse').textContent = t('Browse all 28 payment issues', 'सभी 28 भुगतान समस्याएँ देखें', 'सर्व २८ देयक समस्या पहा', 'అన్ని 28 చెల్లింపు సమస్యలు చూడండి');
  $('browseStart').textContent = t('Browse by category ↓', 'श्रेणी से देखें ↓', 'गटानुसार पहा ↓', 'వర్గం ద్వారా చూడండి ↓');
  $('clear').textContent = t('New search', 'नई खोज', 'नवीन शोध', 'కొత్త శోధన');

  $('examples').textContent = t('Try an example', 'उदाहरण', 'उदाहरण', 'ఉదాహరణ');
  for (const s of ['खाता फ्रीज है', 'बँकेचे विलीनीकरण', 'ఆధార్ లింక్ కాలేదు', 'KYC pending']) {
    btn($('examples'), s, () => {
      if ($('submit').disabled) return;
      $('q').value = s;
      $('submit').requestSubmit ? $('submit').requestSubmit() : $('ask').dispatchEvent(new Event('submit', { cancelable: true }));
    });
  }
  const modeNote = live ? t('Live search via BharatGen Param 2', 'BharatGen Param 2 लाइव खोज', 'BharatGen Param 2 थेट शोध', 'BharatGen Param 2 లైవ్ శోధన') : t('Local keyword search (offline preview)', 'स्थानीय कीवर्ड खोज (ऑफ़लाइन पूर्वावलोकन)', 'स्थानिक कीवर्ड शोध (ऑफलाइन आवृत्ती)', 'స్థానిక కీవర్డ్ శోధన (ఆఫ్‌లైన్)');
  $('privacy').textContent = t('Leave out names, Aadhaar and account numbers.', 'नाम, आधार या खाता संख्या न लिखें।', 'नाव, आधार किंवा खाते क्रमांक लिहू नका.', 'పేరు, ఆధార్ లేదా ఖాతా సంఖ్య రాయవద్దు.') + '  ·  ' + modeNote;

  updateJourney(currentStep);
  renderSavedStrip();
  renderGroups();
  catalog();
  if (chosen) answer(chosen, false);
  else if (last) matches();
  renderFallbackNotice();
  if (v6 && v6.syncToolbarLabels) v6.syncToolbarLabels();
}
$('lang').onchange = () => {
  manualLangOverride = true;
  localStorage.setItem('haqsetu_lang_manual', '1');
  translate();
};
$('browseStart').onclick = () => $('categoryWizard').scrollIntoView({ block: 'start' });

const STOPWORDS = new Set((
  'my the a an to has is was been i for of it and in are am were be being have had ' +
  'how what why who when where which can could would should do does did may might must ' +
  'will shall you your our their this that these those there here from with about by on at or as if so then than ' +
  'में है का है। आहे'
).split(/\s+/));

function keywords(q) {
  const tok = s => new Set(
    s.normalize('NFC').toLowerCase()
      .replace(/[?.,!;:'"()[\]{}<>/\\|\-_\u0964\u0965]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(w => w && !STOPWORDS.has(w))
  );
  const a = tok(q);
  if (!a.size) return [];
  return rows.map(r => {
    const b = tok(r.slice(2).join(' '));
    return [r[0], [...a].filter(x => b.has(x)).length / Math.sqrt(Math.max(1, b.size) * Math.max(1, a.size))];
  }).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
}

function flagsFor(q) {
  const f = {};
  for (const k in patterns) f[k] = new RegExp(patterns[k], 'i').test(q);
  return f;
}

function offlineDecision(q, pairs) {
  const f = flagsFor(q);
  const scoped = Boolean(f.scope || f.specific || f.type);
  if (f.other && !f.scope && !f.type) return 'outside';
  if (!f.specific && !f.type && f.vague && q.trim().split(/\s+/).length <= 6) return 'clarify';
  const top1 = pairs.length ? pairs[0][1] : 0;
  if (!scoped && top1 < 0.14) return 'outside';
  return pairs.length ? 'match' : scoped ? 'clarify' : 'outside';
}

async function search(q, plot = false, mode = 'baseline', th = null) {
  if (q.trim().length < 2 || q.length > 400 || (q.match(/\p{Nd}/gu) || []).length > 2 || /@|https?:\/\//i.test(q)) {
    throw Error(t('Use short status wording only. Remove numbers, emails, and links.', 'केवल छोटा स्थिति पाठ लिखें। संख्या, ईमेल या लिंक हटाएँ।', 'फक्त लहान स्थिती मजकूर लिहा. क्रमांक व लिंक काढून टाका.', 'చిన్న స్థితి పదాలు మాత్రమే రాయండి. సంఖ్యలు, లింకులు తొలగించండి.'));
  }
  if (offline) {
    const keyword = keywords(q);
    return { keyword, param: [], decision: offlineDecision(q, keyword), mode: 'keyword', ms: 1 };
  }
  const res = await fetch('/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q, plot, mode, thresholds: th || undefined })
  });
  const d = await res.json();
  if (!res.ok) throw Error(d.error || 'Search failed');
  return d;
}

$('ask').onsubmit = async e => {
  e.preventDefault();
  if ($('submit').disabled) return;
  $('clear').disabled = true;
  $('q').readOnly = true;
  $('submit').disabled = true;
  $('message').textContent = t('Searching…', 'खोज रहे हैं…', 'शोधत आहे…', 'వెతుకుతున్నాము…');
  $('result').replaceChildren();
  $('pocketPassRoot').replaceChildren();
  pocketOpen = false;
  last = chosen = null;
  updateJourney(2);

  try {
    const d = await search($('q').value);
    if (d.detectedLang !== undefined && !isNaN(d.detectedLang)) {
      const detIdx = Number(d.detectedLang);
      const detInfo = d.detectedLangInfo || { lang: detIdx, confidence: 'high', candidates: [detIdx] };
      if (!manualLangOverride && detIdx >= 0 && detIdx < LANGUAGES.length) {
        const langChanged = (lang !== detIdx);
        lang = detIdx;
        const sel = $('lang');
        if (sel) sel.selectedIndex = lang;
        localStorage.setItem('haqsetu_lang', lang);
        if (langChanged) translate();
      }
      renderDetectedLangBanner(detIdx, detInfo, manualLangOverride);
    }
    replayMode = false;
    const state = d.decision;
    $('returnDemo').hidden = true;
    record(state);
    record('lang-' + lang);
    const labelStr = live
      ? ('Param 2 · ' + (d.mode === 'multivector' ? 'Multi-vector' : 'Baseline'))
      : t('Local keyword overlap', 'स्थानीय कीवर्ड मिलान', 'स्थानिक कीवर्ड जुळणी', 'స్థానిక కీవర్డ్ సరిపోలిక');
    last = { kind: state === 'match' ? null : state, ids: (live ? d.param : d.keyword).map(p => p[0]), label: labelStr };
    $('message').textContent = '';
    matches();
  } catch (err) {
    $('message').textContent = err.message;
    updateJourney(1);
  } finally {
    $('clear').disabled = false;
    $('q').readOnly = false;
    $('submit').disabled = false;
  }
};

function list(title, pairs, expected) {
  return '<div><b>' + title + '</b>' + (pairs.map(([id, s], i) => '<div class="score ' + (expected === id ? 'hit' : '') + '"><span>' + (i + 1) + '. ' + row(id)[2] + '</span><b>' + (s == null ? '#' + id : s.toFixed(3)) + '</b></div>').join('') || '<p>No matching terms</p>') + '</div>';
}

function plot(points) {
  if (!points.length) return;
  const limits = [0, 1].map(k => [Math.min(...points.map(p => p[k])), Math.max(...points.map(p => p[k]))]);
  $('mapnote').textContent = 'Approximate PCA view · gold star = query, outlined dots = top three in 2,048 dimensions. Select a point to inspect.';
  $('plot').replaceChildren();
  points.forEach((p, i) => {
    const r = rows[i];
    const title = r ? r[2] + ' · ' + r[1] : 'Your query';
    const b = btn($('plot'), r ? '' : '★', () => { $('point').textContent = title; });
    b.title = title;
    b.setAttribute('aria-label', title);
    b.onfocus = b.onmouseenter = b.onclick;
    b.style.background = r ? ['', '#047361', '#9a6598', '#477dd2'][cat(r)] : '#ffbe56';
    p.forEach((v, k) => { b.style[k ? 'bottom' : 'left'] = (6 + 88 * (v - limits[k][0]) / (limits[k][1] - limits[k][0] || 1)) + '%'; });
  });
}

function focusMap(points, pairs) {
  plot(points);
  if (!points.length) return;
  $('nearby').replaceChildren();
  for (const [id, score] of pairs) {
    const i = rows.indexOf(row(id));
    const dotEl = $('plot').children[i];
    if (dotEl) {
      dotEl.className = 'neighbor';
      btn($('nearby'), row(id)[2] + ' · ' + score.toFixed(3), () => { dotEl.focus(); dotEl.onfocus(); });
    }
  }
}

$('duo').onsubmit = async e => {
  e.preventDefault();
  $('sim').textContent = 'Comparing…';
  try {
    const d = await (await fetch('/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: $('one').value, other: $('two').value }) })).json();
    $('sim').textContent = d.error || ('Cosine similarity  ' + d.similarity.toFixed(4) + '   ·   Scale −1 to 1');
  } catch {
    $('sim').textContent = 'Connection failed.';
  }
};
if (!live) {
  $('duo').hidden = true;
  $('sim').textContent = 'Live comparison and mapping require the local Python app with a BharatGen team key.';
  $('mapnote').textContent = 'Saved rankings do not contain raw vectors. Run locally with a team key to draw this map.';
}

function savedGuide(x) {
  const revision = v4 ? 'V4' : 'V3';
  $('q').value = x[1];
  $('message').textContent = '';
  chosen = null;
  pocketOpen = false;
  replayMode = true;
  last = { kind: x[5] === 'match' ? null : x[5], ids: x[3], label: 'Saved ' + revision + ' Param 2 replay · ' + x[0] };
  location.hash = 'guide';
  setTimeout(() => { if (replayMode && last) matches(); }, 100);
}

const dash = initJudgeAndOps({
  $, btn, rows, cases, versions: versions || {}, analytics: analytics || {}, summaries,
  v4, latest, live, offline, thresholds: thresholds || {},
  record, search, savedGuide, row, cat, list, focusMap,
  getSession: () => session
});

function route() {
  const j = location.hash === '#judge';
  const o = location.hash === '#ops';
  $('guide').hidden = j || o;
  $('judge').hidden = !j;
  $('lang').hidden = j || o;
  $('ops').hidden = !o;
  $('oTab').className = o ? 'active' : '';
  if (o) dash.activity();
  $('gTab').className = j || o ? '' : 'active';
  $('jTab').className = j ? 'active' : '';
  window.scrollTo(0, 0);
}

$('q').oninput = () => {
  chosen = last = null;
  pocketOpen = false;
  $('result').replaceChildren();
  $('pocketPassRoot').replaceChildren();
  $('message').textContent = '';
  updateJourney(1);
};
$('toDemo').onclick = () => { location.hash = 'judge'; setTimeout(() => $('tour').scrollIntoView({ block: 'center' }), 100); };
$('returnDemo').onclick = () => $('toDemo').click();

function resetGuide() {
  $('q').value = '';
  $('result').replaceChildren();
  $('pocketPassRoot').replaceChildren();
  $('message').textContent = '';
  last = chosen = null;
  pocketOpen = false;
  replayMode = false;
  $('returnDemo').hidden = true;
  filter = 0;
  groupFilter = '';
  updateJourney(1);
  renderGroups();
  catalog();
  $('q').focus();
}
$('clear').onclick = resetGuide;

// Keyboard Escape support across all modals & Pocket Pass
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    for (const id of ['iosModal', 'grievanceModal', 'glossaryModal', 'verificationModal']) {
      const m = $(id);
      if (m && !m.hidden) {
        m.hidden = true;
        return;
      }
    }
    if (pocketOpen) {
      pocketOpen = false;
      $('pocketPassRoot').replaceChildren();
      updateJourney(5);
    }
  }
});

// Online / offline indicator + PWA install prompt + Service Worker
function syncNetworkBanner() {
  $('offlineBanner').hidden = navigator.onLine;
}
window.addEventListener('online', syncNetworkBanner);
window.addEventListener('offline', syncNetworkBanner);
syncNetworkBanner();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

let deferredPrompt = null;
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
if (!isStandalone && isIOS) {
  $('pwaInstallBtn').hidden = false;
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  if (!isStandalone) $('pwaInstallBtn').hidden = false;
});
window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  $('pwaInstallBtn').hidden = true;
});
$('pwaInstallBtn').onclick = async () => {
  if (deferredPrompt) {
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === 'accepted') $('pwaInstallBtn').hidden = true;
    deferredPrompt = null;
  } else if (isIOS) {
    $('iosModal').hidden = false;
  }
};
$('iosClose').onclick = () => { $('iosModal').hidden = true; };

window.onhashchange = route;
v6 = initV6Features({ $, btn, rows, row, t, lang: () => lang, v5IssueOf, refs });
translate();
route();

function renderDetectedLangBanner(detectedIdx, detInfo = null, isManual = false) {
  const langObj = LANGUAGES[detectedIdx] || LANGUAGES[0];
  let banner = $('detectedLangBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'detectedLangBanner';
    banner.className = 'detectedLangBanner noprint';
    const searchBox = $('searchBox');
    if (searchBox) searchBox.after(banner);
  }
  banner.replaceChildren();
  const left = document.createElement('span');
  const display = langObj.native === langObj.name ? langObj.name : (langObj.native + ' (' + langObj.name + ')');
  let msg = 'Detected query language: ' + display;
  if (isManual && detectedIdx !== lang) {
    const activeObj = LANGUAGES[lang] || LANGUAGES[0];
    msg += ' · Manual override active (' + activeObj.name + ')';
  } else if (detInfo && detInfo.confidence === 'uncertain') {
    msg += ' · Uncertain match — please confirm if another language was intended';
  }
  left.textContent = msg;

  const actions = document.createElement('div');
  actions.className = 'flex';
  if (isManual && detectedIdx !== lang) {
    const useDetBtn = document.createElement('button');
    useDetBtn.type = 'button';
    useDetBtn.className = 'linkBtn';
    useDetBtn.textContent = 'Switch to ' + langObj.name;
    useDetBtn.onclick = () => {
      manualLangOverride = false;
      localStorage.removeItem('haqsetu_lang_manual');
      $('lang').selectedIndex = detectedIdx;
      translate();
      renderDetectedLangBanner(detectedIdx, detInfo, false);
    };
    actions.append(useDetBtn);
  }
  if (detInfo && detInfo.confidence === 'uncertain' && Array.isArray(detInfo.candidates)) {
    detInfo.candidates.filter(c => c !== lang && LANGUAGES[c]).slice(0, 2).forEach(candIdx => {
      const candBtn = document.createElement('button');
      candBtn.type = 'button';
      candBtn.className = 'linkBtn';
      candBtn.textContent = 'Use ' + LANGUAGES[candIdx].name;
      candBtn.onclick = () => {
        manualLangOverride = true;
        localStorage.setItem('haqsetu_lang_manual', '1');
        $('lang').selectedIndex = candIdx;
        translate();
        renderDetectedLangBanner(detectedIdx, detInfo, true);
      };
      actions.append(candBtn);
    });
  }
  const changeBtn = document.createElement('button');
  changeBtn.type = 'button';
  changeBtn.className = 'linkBtn';
  changeBtn.textContent = isManual ? 'Resume auto-detect' : 'Change language';
  changeBtn.onclick = () => {
    if (isManual) {
      manualLangOverride = false;
      localStorage.removeItem('haqsetu_lang_manual');
      $('lang').selectedIndex = detectedIdx;
      translate();
      renderDetectedLangBanner(detectedIdx, detInfo, false);
    } else {
      $('lang').focus();
    }
  };
  actions.append(changeBtn);
  banner.append(left, actions);
}

