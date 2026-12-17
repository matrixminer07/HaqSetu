/* HaqSetu V5 · Pocket Pass & Local Progress Tracker (stores issue IDs & completion states only; never query text) */
const PROGRESS_KEY = 'haqsetu_v5_progress';
const LANG_NAMES = ['English', 'हिन्दी (Hindi)', 'मराठी (Marathi)', 'తెలుగు (Telugu)'];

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
    const staffLang = parsed && parsed.prefs && Number.isInteger(parsed.prefs.staffLang) ? Math.min(3, Math.max(0, parsed.prefs.staffLang)) : 2;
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
  st.prefs.staffLang = Math.min(3, Math.max(0, Number(staffLang) || 0));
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

  const progress = loadProgress();
  let sLang = Number.isInteger(studentLangInit) ? studentLangInit : 0;
  let oLang = progress.prefs.staffLang;
  if (oLang === sLang && sLang === 0) oLang = 2; // Default helpful pair EN <-> Marathi in Maharashtra

  const pass = document.createElement('section');
  pass.className = 'pocketPass';
  pass.setAttribute('aria-label', 'HaqSetu Pocket Pass');

  const greetOfficer = [
    'Hello, my MahaDBT scholarship payment showed this status. Could you please help check this?',
    'नमस्ते, मेरी MahaDBT छात्रवृत्ति के भुगतान में यह स्थिति दिखी है। कृपया इसे जाँचने में मदद करें।',
    'नमस्कार, माझ्या MahaDBT शिष्यवृत्ती देयकात ही स्थिती दिसत आहे. कृपया ती तपासण्यास मदत कराल का?',
    'నమస్కారం, నా MahaDBT స్కాలర్‌షిప్ చెల్లింపులో ఈ స్థితి కనిపించింది. దయచేసి దీన్ని తనిఖీ చేయగలరా?'
  ];
  const destLabel = [
    { Bank: 'Bank branch', College: 'College scholarship desk', Profile: 'MahaDBT portal profile' },
    { Bank: 'बैंक शाखा', College: 'कॉलेज छात्रवृत्ति डेस्क', Profile: 'MahaDBT पोर्टल प्रोफ़ाइल' },
    { Bank: 'बँक शाखा', College: 'महाविद्यालय शिष्यवृत्ती कक्ष', Profile: 'MahaDBT पोर्टल प्रोफाइल' },
    { Bank: 'బ్యాంకు శాఖ', College: 'కళాశాల స్కాలర్‌షిప్ డెస్క్', Profile: 'MahaDBT పోర్టల్ ప్రొఫైల్' }
  ];

  function buildPlainText() {
    const refText = 'MahaDBT FAQ #' + refsList.join(', #');
    return [
      'HaqSetu Pocket Pass · ' + refText,
      'Office: ' + destLabel[sLang][v5Issue.dest] + ' / ' + destLabel[oLang][v5Issue.dest],
      '',
      '[' + LANG_NAMES[sLang] + ']',
      v5Issue.titles[sLang],
      v5Issue.explanations[sLang],
      'Question: ' + v5Issue.questions[sLang],
      '',
      '[' + LANG_NAMES[oLang] + ']',
      greetOfficer[oLang],
      v5Issue.titles[oLang] + ': ' + v5Issue.actions[oLang],
      'Question: ' + v5Issue.questions[oLang],
      '',
      'Official source: ' + sourceUrl
    ].join('\n');
  }

  function draw() {
    pass.replaceChildren();
    const header = document.createElement('div');
    header.className = 'line pocketHeader';
    const titleBox = document.createElement('div');
    titleBox.innerHTML = '<div class="eyebrow">HaqSetu Pocket Pass · ' + destLabel[sLang][v5Issue.dest] + ' · MahaDBT #' + refsList.join(', #') + '</div><h3>' + t('Bilingual assistance card', 'द्विभाषी सहायता कार्ड', 'द्विभाषिक मदत कार्ड', 'ద్విభాషా సహాయ కార్డు') + '</h3>';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'noprint';
    closeBtn.textContent = t('Hide card', 'कार्ड छिपाएँ', 'कार्ड लपवा', 'కార్డు దాచు');
    closeBtn.onclick = () => {
      root.replaceChildren();
      if (onClose) onClose();
    };
    header.append(titleBox, closeBtn);
    pass.append(header);

    const langRow = document.createElement('div');
    langRow.className = 'pocketLangRow noprint';

    function makeLangPicker(labelText, value, onChange) {
      const lbl = document.createElement('label');
      lbl.textContent = labelText;
      const sel = document.createElement('select');
      LANG_NAMES.forEach((n, idx) => sel.add(new Option(n, String(idx))));
      sel.value = String(value);
      sel.onchange = () => onChange(Number(sel.value));
      lbl.append(sel);
      return lbl;
    }

    langRow.append(
      makeLangPicker(t('Your language', 'आपकी भाषा', 'तुमची भाषा', 'మీ భాష'), sLang, v => { sLang = v; draw(); }),
      makeLangPicker(t('Bank / college officer language', 'बैंक / कॉलेज अधिकारी की भाषा', 'बँक / कॉलेज अधिकाऱ्याची भाषा', 'బ్యాంకు / కళాశాల అధికారి భాష'), oLang, v => { oLang = v; setStaffLangPref(v); draw(); })
    );
    pass.append(langRow);

    const cols = document.createElement('div');
    cols.className = 'pocketCols';

    const left = document.createElement('div');
    left.className = 'pocketCol';
    left.lang = ['en', 'hi', 'mr', 'te'][sLang];
    left.innerHTML =
      '<div class="eyebrow">' + t('For you', 'आपके लिए', 'तुमच्यासाठी', 'మీ కోసం') + ' · ' + LANG_NAMES[sLang] + '</div>' +
      '<h4>' + v5Issue.titles[sLang] + '</h4>' +
      '<p>' + v5Issue.explanations[sLang] + '</p>' +
      '<p class="pocketQuestion">' + v5Issue.questions[sLang] + '</p>';

    const right = document.createElement('div');
    right.className = 'pocketCol staffCol';
    right.lang = ['en', 'hi', 'mr', 'te'][oLang];
    right.innerHTML =
      '<div class="eyebrow">' + ['Show to officer', 'अधिकारी को दिखाएँ', 'अधिकाऱ्याला दाखवा', 'అధికారికి చూపించండి'][oLang] + ' · ' + LANG_NAMES[oLang] + '</div>' +
      '<p>' + greetOfficer[oLang] + '</p>' +
      '<h4>' + v5Issue.titles[oLang] + '</h4>' +
      '<p>' + v5Issue.actions[oLang] + '</p>' +
      '<p class="pocketQuestion">' + v5Issue.questions[oLang] + '</p>';

    cols.append(left, right);
    pass.append(cols);

    const foot = document.createElement('div');
    foot.className = 'pocketFoot line';
    const note = document.createElement('span');
    note.textContent = t(
      'Privacy reminder: Do not write Aadhaar, bank account numbers, passwords, or OTPs on this card. Source: MahaDBT FAQ #' + refsList.join(', #'),
      'गोपनीयता: इस कार्ड पर आधार, खाता संख्या, पासवर्ड या OTP न लिखें। स्रोत: MahaDBT FAQ #' + refsList.join(', #'),
      'गोपनीयता: या कार्डवर आधार, खाते क्रमांक, पासवर्ड किंवा OTP लिहू नका. स्रोत: MahaDBT FAQ #' + refsList.join(', #'),
      'గోప్యత: ఈ కార్డుపై ఆధార్, ఖాతా సంఖ్య, పాస్‌వర్డ్ లేదా OTP రాయవద్దు. మూలం: MahaDBT FAQ #' + refsList.join(', #')
    );

    const actionsRow = document.createElement('div');
    actionsRow.className = 'flex noprint';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.textContent = t('Copy Pocket Pass', 'Pocket Pass कॉपी करें', 'Pocket Pass कॉपी करा', 'Pocket Pass కాపీ');
    copyBtn.onclick = async () => {
      const txt = buildPlainText();
      try {
        await navigator.clipboard.writeText(txt);
        copyBtn.textContent = t('Copied ✓', 'कॉपी हुआ ✓', 'कॉपी झाले ✓', 'కాపీ అయింది ✓');
        setTimeout(() => { copyBtn.textContent = t('Copy Pocket Pass', 'Pocket Pass कॉपी करें', 'Pocket Pass कॉपी करा', 'Pocket Pass కాపీ'); }, 2200);
      } catch {
        window.prompt('Copy Pocket Pass', txt);
      }
    };

    const printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 'primary';
    printBtn.textContent = t('Print / Save PDF', 'प्रिंट / PDF सहेजें', 'प्रिंट / PDF जतन करा', 'ప్రింట్ / PDF సేవ్');
    printBtn.onclick = () => window.print();

    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.textContent = t('Share', 'शेयर करें', 'शेअर करा', 'షేర్ చేయండి');
    shareBtn.onclick = async () => {
      const txt = buildPlainText();
      if (navigator.share) {
        try {
          await navigator.share({ title: 'HaqSetu Pocket Pass · ' + v5Issue.titles[sLang], text: txt });
          return;
        } catch {
          // User cancelled or share unsupported in context; fall back to copy
        }
      }
      try {
        await navigator.clipboard.writeText(txt);
        shareBtn.textContent = t('Copied to share ✓', 'कॉपी हुआ ✓', 'शेअरसाठी कॉपी ✓', 'షేర్‌కు కాపీ ✓');
        setTimeout(() => { shareBtn.textContent = t('Share', 'शेयर करें', 'शेअर करा', 'షేర్ చేయండి'); }, 2200);
      } catch {
        window.prompt('Share text', txt);
      }
    };

    const st = loadProgress();
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    const isSaved = Boolean(st.saved[rowObj[0]]);
    saveBtn.textContent = isSaved
      ? t('Saved locally ✓', 'स्थानीय रूप से सहेजा गया ✓', 'स्थानिक पातळीवर जतन ✓', 'స్థానికంగా సేవ్ అయింది ✓')
      : t('Save progress locally', 'प्रगति सहेजें', 'प्रगती जतन करा', 'పురోగతి సేవ్ చేయండి');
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
