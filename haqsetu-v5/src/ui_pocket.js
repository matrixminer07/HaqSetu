/* HaqSetu V6.2 · Pocket Pass & Local Progress Tracker (24-language compiled registry; stores issue IDs & completion states only) */
const PROGRESS_KEY = 'haqsetu_v5_progress';

function _i18n() {
  return (typeof HAQSETU_I18N !== 'undefined') ? HAQSETU_I18N : null;
}

function _normLang(idx, fallback = 0) {
  const n = Number(idx);
  const reg = _i18n();
  const max = reg ? reg.LANGUAGES.length - 1 : 23;
  if (!Number.isInteger(n) || n < 0 || n > max) return fallback;
  return n;
}

function _langDisplayName(idx) {
  const reg = _i18n();
  if (reg) return reg.langName(idx);
  return 'Language #' + _normLang(idx);
}

function _escPocket(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { saved: {}, prefs: { staffLang: 2 } };
    const parsed = JSON.parse(raw);
    const saved = {};
    if (parsed && typeof parsed.saved === 'object' && parsed.saved) {
      for (const [id, entry] of Object.entries(parsed.saved)) {
        if (/^\d+$/.test(id) && entry && typeof entry === 'object') {
          saved[id] = {
            status: entry.status === 'done' ? 'done' : 'in_progress',
            checks: Array.isArray(entry.checks) ? entry.checks.slice(0, 3).map(Boolean) : [false, false, false],
            updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : ''
          };
        }
      }
    }
    const staffLang = (parsed && parsed.prefs && Number.isInteger(parsed.prefs.staffLang))
      ? _normLang(parsed.prefs.staffLang, 2)
      : 2;
    return { saved, prefs: { staffLang } };
  } catch {
    return { saved: {}, prefs: { staffLang: 2 } };
  }
}

function saveProgress(state) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function toggleIssueSaved(id, forceSave) {
  const st = loadProgress();
  if (st.saved[id] && !forceSave) {
    delete st.saved[id];
  } else if (!st.saved[id]) {
    st.saved[id] = { status: 'in_progress', checks: [false, false, false], updatedAt: new Date().toISOString().slice(0, 10) };
  }
  saveProgress(st);
  return st;
}

function setIssueCheck(id, idx, checked) {
  const st = loadProgress();
  if (!st.saved[id]) {
    st.saved[id] = { status: 'in_progress', checks: [false, false, false], updatedAt: new Date().toISOString().slice(0, 10) };
  }
  st.saved[id].checks[idx] = !!checked;
  const allDone = st.saved[id].checks.every(Boolean);
  st.saved[id].status = allDone ? 'done' : 'in_progress';
  st.saved[id].updatedAt = new Date().toISOString().slice(0, 10);
  saveProgress(st);
  return st;
}

function setIssueStatus(id, status) {
  const st = loadProgress();
  if (!st.saved[id]) {
    st.saved[id] = { status: status === 'done' ? 'done' : 'in_progress', checks: [false, false, false], updatedAt: new Date().toISOString().slice(0, 10) };
  } else {
    st.saved[id].status = status === 'done' ? 'done' : 'in_progress';
    st.saved[id].updatedAt = new Date().toISOString().slice(0, 10);
  }
  saveProgress(st);
  return st;
}

function setStaffLangPref(staffLang) {
  const st = loadProgress();
  st.prefs.staffLang = _normLang(staffLang, 2);
  saveProgress(st);
  return st;
}

function clearAllProgress() {
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // ignore
  }
}

function renderPocketPass(ctx) {
  const { root, rowObj, v5Issue, refsList, sourceUrl, studentLangInit, t, recordFn, onProgressChange, onClose } = ctx;
  root.replaceChildren();
  if (!rowObj || !v5Issue) return;

  const reg = _i18n();
  const progress = loadProgress();
  let sLang = _normLang(studentLangInit, 0);
  let oLang = _normLang(progress.prefs.staffLang, 2);
  if (oLang === sLang && sLang === 0) oLang = 2; // Helpful default EN <-> Marathi in Maharashtra

  const pass = document.createElement('section');
  pass.className = 'pocketPass';
  pass.setAttribute('aria-label', 'HaqSetu Pocket Pass');

  function pickArr(arr, idx) {
    if (reg) return reg.pick(arr, idx);
    const candidate = Array.isArray(arr) ? arr[idx] : '';
    if (typeof candidate === 'string' && candidate.trim()) return { text: candidate, fallback: false };
    const en = Array.isArray(arr) && typeof arr[0] === 'string' ? arr[0] : '';
    return { text: en, fallback: idx !== 0 && Boolean(en) };
  }

  function resolveField(field, idx) {
    return pickArr(v5Issue[field], idx);
  }

  function pocketPack(idx) {
    if (reg && reg.sectionPack) {
      return reg.sectionPack('pocket', idx);
    }
    return {
      fallback: idx > 3,
      data: {
        title: t('Bilingual assistance card', 'द्विभाषी सहायता कार्ड', 'द्विभाषिक मदत कार्ड', 'ద్విభాషా సహాయ కార్డు'),
        hideCard: t('Hide card', 'कार्ड छिपाएँ', 'कार्ड लपवा', 'కార్డు దాచు'),
        yourLanguage: t('Your language', 'आपकी भाषा', 'तुमची भाषा', 'మీ భాష'),
        officerLanguage: t('Bank / college officer language', 'बैंक / कॉलेज अधिकारी की भाषा', 'बँक / कॉलेज अधिकाऱ्याची भाषा', 'బ్యాంకు / కళాశాల అధికారి భాష'),
        forYou: t('For you', 'आपके लिए', 'तुमच्यासाठी', 'మీ కోసం'),
        showToOfficer: 'Show to officer',
        greetOfficer: 'Hello, my MahaDBT scholarship payment showed this status. Could you please help check this?',
        privacyReminder: 'Privacy reminder: Do not write Aadhaar, bank account numbers, passwords, or OTPs on this card.',
        copyPass: t('Copy Pocket Pass', 'Pocket Pass कॉपी करें', 'Pocket Pass कॉपी करा', 'Pocket Pass కాపీ'),
        copied: t('Copied ✓', 'कॉपी हुआ ✓', 'कॉपी झाले ✓', 'కాపీ అయింది ✓'),
        printPdf: t('Print / Save PDF', 'प्रिंट / PDF सहेजें', 'प्रिंट / PDF जतन करा', 'ప్రింట్ / PDF సేవ్'),
        share: t('Share', 'शेयर करें', 'शेअर करा', 'షేర్ చేయండి'),
        copiedToShare: t('Copied to share ✓', 'कॉपी हुआ ✓', 'शेअरसाठी कॉपी ✓', 'షేర్‌కు కాపీ ✓'),
        savedLocally: t('Saved locally ✓', 'स्थानीय रूप से सहेजा गया ✓', 'स्थानिक पातळीवर जतन ✓', 'స్థానికంగా సేవ్ అయింది ✓'),
        saveProgress: t('Save progress locally', 'प्रगति सहेजें', 'प्रगती जतन करा', 'పురోగతి సేవ్ చేయండి')
      }
    };
  }

  function getDest(idx) {
    if (reg) return reg.destLabel(v5Issue.dest, idx);
    return { text: v5Issue.dest || 'Office', fallback: false };
  }

  function getGreet(idx) {
    if (reg) return reg.greetOfficer(idx);
    return { text: 'Hello, my MahaDBT scholarship payment showed this status. Could you please help check this?', fallback: idx !== 0 };
  }

  function getOfficerHeader(idx) {
    if (reg) return reg.showToOfficerLabel(idx);
    return { text: 'Show to officer', fallback: idx !== 0 };
  }

  function buildPlainText() {
    const refText = 'MahaDBT FAQ #' + refsList.join(', #');
    const sDest = getDest(sLang).text;
    const oDest = getDest(oLang).text;
    const sTitle = resolveField('titles', sLang).text;
    const sExp = resolveField('explanations', sLang).text;
    const sQ = resolveField('questions', sLang).text;
    const oTitle = resolveField('titles', oLang).text;
    const oAct = resolveField('actions', oLang).text;
    const oQ = resolveField('questions', oLang).text;
    return [
      'HaqSetu Pocket Pass · ' + refText,
      'Office: ' + sDest + ' / ' + oDest,
      '',
      '[' + _langDisplayName(sLang) + ']',
      sTitle,
      sExp,
      sQ,
      '',
      '[' + _langDisplayName(oLang) + ']',
      getGreet(oLang).text,
      oTitle + ': ' + oAct,
      oQ,
      '',
      'Official source: ' + sourceUrl
    ].join('\n');
  }

  function draw() {
    pass.replaceChildren();
    const sMeta = reg ? reg.langMeta(sLang) : { code: 'en', rtl: false };
    const oMeta = reg ? reg.langMeta(oLang) : { code: 'mr', rtl: false };

    const sPack = pocketPack(sLang);
    const sLabels = sPack.data;
    const oPack = pocketPack(oLang);

    const sTitle = resolveField('titles', sLang);
    const sExp = resolveField('explanations', sLang);
    const sQ = resolveField('questions', sLang);
    const sDest = getDest(sLang);

    const oGreet = getGreet(oLang);
    const oHead = getOfficerHeader(oLang);
    const oTitle = resolveField('titles', oLang);
    const oAct = resolveField('actions', oLang);
    const oQ = resolveField('questions', oLang);

    const sHasFallback = sPack.fallback || sTitle.fallback || sExp.fallback || sQ.fallback || sDest.fallback;
    const oHasFallback = oPack.fallback || oGreet.fallback || oHead.fallback || oTitle.fallback || oAct.fallback || oQ.fallback;
    const sIsDraft = reg && reg.reviewStatus(sLang) === 'draft_human_review';
    const oIsDraft = reg && reg.reviewStatus(oLang) === 'draft_human_review';

    const header = document.createElement('div');
    header.className = 'line pocketHeader';
    const titleBox = document.createElement('div');
    titleBox.innerHTML =
      '<div class="eyebrow">HaqSetu Pocket Pass · ' + _escPocket(sDest.text) + ' · MahaDBT #' + _escPocket(refsList.join(', #')) + '</div>' +
      '<h3>' + _escPocket(sLabels.title) + '</h3>';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'noprint';
    closeBtn.textContent = sLabels.hideCard;
    closeBtn.onclick = () => {
      root.replaceChildren();
      if (onClose) onClose();
    };
    header.append(titleBox, closeBtn);
    pass.append(header);

    const langRow = document.createElement('div');
    langRow.className = 'pocketLangRow noprint';

    const allLangs = reg ? reg.LANGUAGES : [{ idx: 0 }, { idx: 1 }, { idx: 2 }, { idx: 3 }];
    function makeLangPicker(labelText, value, onChange) {
      const lbl = document.createElement('label');
      lbl.textContent = labelText;
      const sel = document.createElement('select');
      allLangs.forEach((_, idx) => sel.add(new Option(_langDisplayName(idx), String(idx))));
      sel.value = String(_normLang(value, 0));
      sel.onchange = () => onChange(_normLang(sel.value, 0));
      lbl.append(sel);
      return lbl;
    }

    langRow.append(
      makeLangPicker(sLabels.yourLanguage, sLang, v => { sLang = v; draw(); }),
      makeLangPicker(sLabels.officerLanguage, oLang, v => { oLang = v; setStaffLangPref(v); draw(); })
    );
    pass.append(langRow);

    if (sHasFallback || oHasFallback) {
      const fb = document.createElement('div');
      fb.className = 'fallbackBanner pocketFallbackBanner';
      fb.setAttribute('role', 'status');
      const parts = [];
      if (sHasFallback) parts.push(_langDisplayName(sLang));
      if (oHasFallback && oLang !== sLang) parts.push(_langDisplayName(oLang));
      fb.textContent = 'English fallback active on card fields where translations are unavailable (' + parts.join(' & ') + ').';
      pass.append(fb);
    } else if (sIsDraft || oIsDraft) {
      const dr = document.createElement('div');
      dr.className = 'draftNoticeBanner pocketFallbackBanner';
      dr.setAttribute('role', 'status');
      dr.textContent = reg.draftNotice(sIsDraft ? sLang : oLang);
      pass.append(dr);
    }

    const cols = document.createElement('div');
    cols.className = 'pocketCols';

    const left = document.createElement('div');
    left.className = 'pocketCol';
    left.lang = sMeta.code;
    left.dir = sMeta.rtl ? 'rtl' : 'ltr';
    left.innerHTML =
      '<div class="eyebrow">' + _escPocket(sLabels.forYou) + ' · ' + _escPocket(_langDisplayName(sLang)) + (sHasFallback ? ' · English fallback' : '') + '</div>' +
      '<h4>' + _escPocket(sTitle.text) + '</h4>' +
      '<p>' + _escPocket(sExp.text) + '</p>' +
      '<p class="pocketQuestion">' + _escPocket(sQ.text) + '</p>';

    const right = document.createElement('div');
    right.className = 'pocketCol staffCol';
    right.lang = oMeta.code;
    right.dir = oMeta.rtl ? 'rtl' : 'ltr';
    right.innerHTML =
      '<div class="eyebrow">' + _escPocket(oHead.text) + ' · ' + _escPocket(_langDisplayName(oLang)) + (oHasFallback ? ' · English fallback' : '') + '</div>' +
      '<p>' + _escPocket(oGreet.text) + '</p>' +
      '<h4>' + _escPocket(oTitle.text) + '</h4>' +
      '<p>' + _escPocket(oAct.text) + '</p>' +
      '<p class="pocketQuestion">' + _escPocket(oQ.text) + '</p>';

    cols.append(left, right);
    pass.append(cols);

    const foot = document.createElement('div');
    foot.className = 'pocketFoot line';
    const note = document.createElement('span');
    note.textContent = sLabels.privacyReminder + ' MahaDBT FAQ #' + refsList.join(', #');

    const actionsRow = document.createElement('div');
    actionsRow.className = 'flex noprint';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.textContent = sLabels.copyPass;
    copyBtn.onclick = async () => {
      const txt = buildPlainText();
      try {
        await navigator.clipboard.writeText(txt);
        copyBtn.textContent = sLabels.copied;
        setTimeout(() => { copyBtn.textContent = sLabels.copyPass; }, 2200);
      } catch {
        window.prompt(sLabels.copyPass, txt);
      }
    };

    const printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 'primary';
    printBtn.textContent = sLabels.printPdf;
    printBtn.onclick = () => window.print();

    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.textContent = sLabels.share;
    shareBtn.onclick = async () => {
      const txt = buildPlainText();
      if (navigator.share) {
        try {
          await navigator.share({ title: 'HaqSetu Pocket Pass · ' + sTitle.text, text: txt });
          return;
        } catch {
          // User cancelled or share unsupported in context; fall back to copy
        }
      }
      try {
        await navigator.clipboard.writeText(txt);
        shareBtn.textContent = sLabels.copiedToShare;
        setTimeout(() => { shareBtn.textContent = sLabels.share; }, 2200);
      } catch {
        window.prompt(sLabels.share, txt);
      }
    };

    const st = loadProgress();
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    const isSaved = Boolean(st.saved[rowObj[0]]);
    saveBtn.textContent = isSaved ? sLabels.savedLocally : sLabels.saveProgress;
    saveBtn.onclick = () => {
      toggleIssueSaved(rowObj[0], true);
      if (onProgressChange) onProgressChange();
      draw();
    };

    actionsRow.append(printBtn, copyBtn, shareBtn, saveBtn);
    foot.append(note, actionsRow);
    pass.append(foot);
  }

  if (recordFn) recordFn('pocket_pass');
  draw();
  root.append(pass);
}
