if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function () { this.textContent = ''; };
const { v4, patterns, rows, cases, actions, v5, v62, uiTranslations, thresholds, analytics, versions, live, offline, latest, summaries, refs } = /*DATA*/null;
if (typeof HAQSETU_I18N !== 'undefined' && HAQSETU_I18N.setTranslations && uiTranslations) {
  HAQSETU_I18N.setTranslations(uiTranslations);
}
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

const uiStr = (key, fallback = '') => {
  if (typeof HAQSETU_I18N !== 'undefined' && HAQSETU_I18N.uiStr) {
    const val = HAQSETU_I18N.uiStr(key, lang, () => { langFallbackUsed = true; });
    if (val) return val;
  }
  if (lang !== 0 && fallback) langFallbackUsed = true;
  return fallback;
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
  uiStr('destAll', 'All'),
  uiStr('destBank', 'Bank'),
  uiStr('destCollege', 'College'),
  uiStr('destProfile', 'Profile')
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
  const reg = (typeof HAQSETU_I18N !== 'undefined') ? HAQSETU_I18N : null;
  const isDraft = reg && reg.reviewStatus && reg.reviewStatus(lang) === 'draft_human_review';
  const showFallback = langFallbackUsed && lang > 0;
  if (!isDraft && !showFallback) {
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
  banner.className = (showFallback ? 'fallbackBanner' : 'draftNoticeBanner') + ' wrap noprint';
  banner.textContent = reg && reg.fallbackNotice
    ? reg.fallbackNotice(lang, showFallback)
    : 'Draft localization — prepared for human linguistic review.';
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
    uiStr('step1', 'Describe problem'),
    uiStr('step2', 'Retrieve matches'),
    uiStr('step3', 'Clarify ambiguity'),
    uiStr('step4', 'Confirm status'),
    uiStr('step5', 'Resolution plan'),
    uiStr('step6', 'Pocket Pass'),
    uiStr('step7', 'Save & track')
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
  openBtn.textContent = uiStr('filterSaved', 'Saved') + ' (' + entries.length + ')';
  openBtn.onclick = () => {
    strip.hidden = !strip.hidden;
    if (!strip.hidden) strip.scrollIntoView({ block: 'nearest' });
  };

  strip.hidden = false;
  strip.replaceChildren();
  const top = document.createElement('div');
  top.className = 'line';
  const title = document.createElement('div');
  title.innerHTML = '<b>' + uiStr('savedTitle', 'Your locally saved issues') + '</b> · <small>' + uiStr('savedDesc', 'Stored on this device by issue ID only (no search text saved).') + '</small>';
  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.textContent = uiStr('clearSaved', 'Clear saved');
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
      ? uiStr('doneLabel', 'Done')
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
  $('catEyebrow').textContent = uiStr('catEyebrow', 'Cannot describe the portal wording?');
  $('catHeading').textContent = uiStr('catHeading', 'Browse by symptom category');
  $('catSub').textContent = uiStr('catSub', 'Select a topic to filter the 28 MahaDBT payment issues below.');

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
      ? uiStr('completedTag', 'Completed')
      : uiStr('savedTag', 'Saved') + ' ' + (st.checks || []).filter(Boolean).length + '/3')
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
    btn($('filters'), uiStr('filterSaved', 'Saved') + ' (' + savedCount + ')', () => {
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
    empty.textContent = uiStr('noMatchingIssues', 'No matching issues in this filter.');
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
    '<div class="eyebrow">' + dest()[cat(r)] + ' · MahaDBT #' + refs[r[0]].join(', #') + (isDone ? ' · ' + uiStr('completedTag', 'Completed') : '') + '</div>' +
    '<button class="noprint" type="button" id="back"></button>' +
    '</div>' +
    '<h2>' + name(r) + '</h2>' +
    '<p class="answerLead">' + explanationText + '</p>' +
    '<div class="resGrid">' +
    '<section class="resBlock"><h3>' + uiStr('actionPlan', 'Numbered action plan') + '</h3>' +
    '<ol class="stepList">' + stepsList.map(s => '<li>' + pickLocalized(s) + '</li>').join('') + '</ol>' +
    '<p style="margin-top:12px;font-size:13.5px"><b>' + uiStr('recommendedContact', 'Recommended contact') + ':</b> ' + contactText + '</p>' +
    '</section>' +
    '<section class="resBlock"><h3>' + uiStr('prepChecklist', 'Preparation checklist') + '</h3>' +
    '<div class="checkList" id="resChecklist"></div>' +
    '<small>' + uiStr('checklistNote', 'Checklist progress is saved on this device by issue ID only.') + '</small>' +
    '</section>' +
    '</div>' +
    '<aside class="askNext"><div class="eyebrow">' + (r[1] === 'Profile'
      ? uiStr('checkPrivately', 'Check privately')
      : r[1] === 'Bank'
        ? uiStr('askBank', 'Questions to ask your bank')
        : uiStr('askCollege', 'Questions to ask your college')) + '</div><div>' + questionText + '</div></aside>' +
    '<div class="line">' +
    '<a href="' + source + '" target="_blank" rel="noopener">MahaDBT official FAQ · ' + r[2] + ' ↗</a>' +
    '<div class="flex noprint">' +
    '<button id="openPassBtn" type="button" class="primary"></button>' +
    '<button id="grievanceBtn" type="button"></button>' +
    '<button id="saveProgressBtn" type="button"></button>' +
    '<button id="print" type="button"></button>' +
    '</div></div>' +
    '<small>' + uiStr('disclaimer', 'Independent civic guide. No fabricated timelines or policies. Always confirm your status on the official MahaDBT portal.') + '</small>' +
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
    rel.innerHTML = '<h4>' + uiStr('relatedHeading', 'Not quite this? Check related statuses:') + '</h4><div class="flex" id="relBtns"></div>';
    box.firstChild.append(rel);
    const rb = rel.querySelector('#relBtns');
    relatedIds.forEach(rid => {
      const rr = row(rid);
      if (rr) btn(rb, name(rr) + ' (#' + rid + ')', () => answer(rr, true));
    });
  }

  $('openPassBtn').textContent = uiStr('preparePocketPass', 'Prepare HaqSetu Pocket Pass');
  $('openPassBtn').onclick = () => openPocketPassFor(r);

  $('grievanceBtn').textContent = uiStr('draftGrievance', 'Draft grievance letter');
  $('grievanceBtn').onclick = () => {
    if (v6 && v6.renderGrievanceModal) v6.renderGrievanceModal(r[0]);
  };

  $('saveProgressBtn').textContent = savedEntry
    ? (isDone ? uiStr('markedResolved', 'Marked resolved ✓') : uiStr('markResolved', 'Mark resolved'))
    : uiStr('saveIssue', 'Save issue locally');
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

  $('print').textContent = uiStr('printPdf', 'Print / Save PDF');
  $('print').onclick = () => window.print();
  $('back').textContent = uiStr('back', 'Back');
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
  btn(buttons, uiStr('copyGuidance', 'Copy guidance'), async () => {
    const text = name(r) + '\n' + explanationText + '\n' + stepsList.map((s, i) => (i + 1) + '. ' + pickLocalized(s)).join('\n') + '\n' + questionText + '\n' + source;
    try {
      await navigator.clipboard.writeText(text);
      buttons.firstChild.textContent = uiStr('copied', 'Copied ✓');
      setTimeout(() => { buttons.firstChild.textContent = uiStr('copyGuidance', 'Copy guidance'); }, 2200);
    } catch {
      window.prompt('Copy guidance', text);
    }
  });
  if (!replayMode) {
    for (const v of ['helpful', 'unhelpful']) {
      btn(buttons, v === 'helpful' ? uiStr('helpful', 'Helpful') : uiStr('notHelpful', 'Not helpful'), () => {
        record(v);
        buttons.children[1].disabled = buttons.children[2].disabled = true;
        const toast = document.createElement('span');
        toast.className = 'toast';
        toast.textContent = uiStr('feedbackRecorded', 'Feedback recorded');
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
  box.innerHTML = '<section class="clarify"><h3>' + uiStr('whichMatches', 'Which message matches your portal?') + '</h3><small>' + methodBadge + ' · ' + uiStr('confirmWording', 'Confirm only if the portal wording matches.') + '</small><div class="tiles" id="options"></div></section>';

  const pair = last.ids.slice(0, 2).sort().join(',');
  const prompts = {
    '3,4': uiStr('prompt34', 'Did the bank ask for documents because you turned 18? If so, choose Turning 18. Otherwise, check for a pending KYC notice.'),
    '1,12': uiStr('prompt112', 'Is the account permanently closed, or has the bank temporarily restricted transactions? Confirm the wording with your bank if unsure.')
  };
  if (!replayMode && flagsFor($('q').value).type) {
    updateJourney(3);
    const typeBox = document.createElement('div');
    typeBox.className = 'typeBox';
    typeBox.textContent = uiStr('promptType14', 'Does the portal reject the type of account (such as FD, loan, PPF, or NRI)?');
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
  btn(box.firstChild, uiStr('noneMatchBrowse', 'None match · browse categories'), () => {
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
    ? uiStr('outsideHeading', 'Outside MahaDBT payment scope')
    : uiStr('clarifyHeading', 'Clarify what the portal status mentions');
  $('result').querySelector('p').textContent = outside
    ? uiStr('outsideDesc', 'HaqSetu only covers MahaDBT scholarship payment errors. If this is about a scholarship transfer, choose an office category below.')
    : uiStr('clarifyDesc', 'Choose the closest topic so we can narrow down the exact MahaDBT status.');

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
      [uiStr('clarifyBank', 'Bank status (closed, frozen, dormant, limits)'), ['12', '1', '6', '14', '2']],
      [uiStr('clarifyKyc', 'KYC or Aadhaar / NPCI linking'), ['3', '4', '11', '30', '33', '59']],
      [uiStr('clarifyTransfer', 'Transfer status (deemed success, limits, clearing)'), ['55', '7', '8', '22']],
      [uiStr('clarifyCollege', 'College or student form / profile'), ['43', '51', '49', '19', '60', '26']]
    ];
    questionsList.forEach(([label, ids]) => btn(choices, label, () => {
      last = { ids, label: uiStr('clarifiedCategory', 'Clarified category') + ' · ' + label };
      matches();
    }));
    btn(choices, uiStr('unsureBrowseAll', 'Unsure · browse all 28 issues'), () => {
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
  langFallbackUsed = false;
  localStorage.setItem('haqsetu_lang', lang);
  document.documentElement.dir = LANGUAGES[lang].rtl ? 'rtl' : 'ltr';
  document.documentElement.lang = LANGUAGES[lang].code;
  $('guide').lang = LANGUAGES[lang].code;
  $('gTab').textContent = uiStr('tabGuide', 'Student guide');
  $('jTab').textContent = uiStr('tabJudge', 'Judge dashboard');
  $('oTab').textContent = uiStr('tabOps', 'Institution');
  $('label').textContent = uiStr('heroEyebrow', 'Maharashtra  /  MahaDBT scholarships');
  $('headline').innerHTML = uiStr('heroHeadline', 'Scholarship stuck?<br><em>Find your next step.</em>');
  $('intro').textContent = uiStr(
    'heroIntro',
    'Describe the payment status in your own words, or choose a symptom category. Leave with a clear plan and a bilingual Pocket Pass.'
  );
  $('q').placeholder = uiStr('searchPlaceholder', 'e.g. My bank account is frozen');
  $('submit').textContent = uiStr('searchSubmit', 'Find guidance') + ' →';
  $('browse').textContent = uiStr('browseHeading', 'Browse all 28 payment issues');
  $('browseStart').textContent = uiStr('browseByCategory', 'Browse by category ↓');
  $('clear').textContent = uiStr('newSearch', 'New search');

  $('examples').textContent = uiStr('tryExample', 'Try an example');
  $('pwaInstallBtn').textContent = uiStr('btnInstall', 'Install app');
  $('toDemo').textContent = uiStr('btnJuryDemo', 'Jury demo') + ' ↗';
  $('returnDemo').textContent = '← ' + uiStr('btnJuryDemo', 'Jury demo');
  for (const id of ['12','54','11','3']) {
    const s = name(row(id));
    btn($('examples'), s, () => {
      if ($('submit').disabled) return;
      $('q').value = s;
      $('submit').requestSubmit ? $('submit').requestSubmit() : $('ask').dispatchEvent(new Event('submit', { cancelable: true }));
    });
  }
  const modeNote = live ? uiStr('modeLive', 'Live search via BharatGen Param 2') : uiStr('modeOffline', 'Local keyword search (offline preview)');
  $('privacy').textContent = uiStr('privacyNote', 'Leave out names, Aadhaar and account numbers.') + '  ·  ' + modeNote;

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
    throw Error(uiStr('validationError', 'Use short status wording only. Remove numbers, emails, and links.'));
  }
  if (offline) {
    const normalized = q.normalize('NFC').toLowerCase().trim();
    const exact = rows.filter(r => name(r).normalize('NFC').toLowerCase().trim() === normalized);
    const keyword = exact.length ? exact.map(r => [r[0],1]) : keywords(q);
    const parts = normalized.replace(/[^a-z]+/g,' ').trim();
    const inferred = /[ಀ-೿]/.test(q) ? 7 :
      /[ঀ-৿]/.test(q) && /আমার|ব্যাংক|অ্যাকাউন্ট/.test(q) && !/[ৰৱ]/.test(q) ? 4 :
      /\b(band|freeze|frozen|block|blocked|pending|stuck|galat|baki|baaki|nahi|nhi|atka|hua|hui|gaya|gayi|raha|rahi) (hai|hain|tha|thi)\b|\b(nahi|nhi) (aaya|aayi|mila|mili|hua|hui|ho)\b|\bho (gaya|gayi)\b/.test(parts) ? 23 : undefined;
    return { detectedLang: inferred, keyword, param: [], decision: offlineDecision(q, keyword), mode: 'keyword', ms: 1 };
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
  $('message').textContent = uiStr('searching', 'Searching…');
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
      : uiStr('localKeywordOverlap', 'Local keyword overlap');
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
  $, btn, rows, cases, versions: versions || {}, v62: v62 || {}, analytics: analytics || {}, summaries,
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
$('lang').selectedIndex = lang;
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
  let msg = uiStr('detectedLangPrefix', 'Detected query language:') + ' ' + display;
  if (isManual && detectedIdx !== lang) {
    const activeObj = LANGUAGES[lang] || LANGUAGES[0];
    msg += ' · Manual override active (' + activeObj.name + ')';
  } else if (detInfo && detInfo.confidence === 'uncertain') {
    msg += ' · ' + uiStr('uncertainMatch', 'Uncertain match — please confirm if another language was intended');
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
  changeBtn.textContent = isManual ? uiStr('resumeAuto', 'Resume auto-detect') : uiStr('changeLang', 'Change language');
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

