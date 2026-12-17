/* HaqSetu V6.2 · Student Utility: 24-Language Grievance Generator, Glossary, Verification Centre, Simple & High-Contrast Modes, Jury Demo */

function initV6Features(ctx) {
  const { $, rows, row, t, lang, refs } = ctx;
  const reg = (typeof HAQSETU_I18N !== 'undefined') ? HAQSETU_I18N : null;

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function uiLabel(key, fallback) {
    const curLang = typeof lang === 'function' ? lang() : 0;
    if (reg && reg.uiStr) {
      const s = reg.uiStr(key, curLang);
      if (s) return s;
    }
    return fallback;
  }

  // 1. Simple Mode & High-Contrast Mode State
  let simpleMode = localStorage.getItem('haqsetu_simple') === 'true';
  let highContrast = localStorage.getItem('haqsetu_contrast') === 'true';
  document.body.classList.toggle('simple-mode', simpleMode);
  document.body.classList.toggle('high-contrast', highContrast);

  function syncToolbarLabels() {
    const smBtn = $('simpleModeBtn');
    if (smBtn) {
      smBtn.setAttribute('aria-pressed', String(simpleMode));
      smBtn.textContent = simpleMode
        ? uiLabel('btnStandardView', 'Standard view')
        : uiLabel('btnSimpleMode', 'Simple mode');
    }
    const hcBtn = $('highContrastBtn');
    if (hcBtn) {
      hcBtn.setAttribute('aria-pressed', String(highContrast));
      hcBtn.textContent = highContrast
        ? uiLabel('btnNormalContrast', 'Normal contrast')
        : uiLabel('btnHighContrast', 'High contrast');
    }
    const glBtn = $('glossaryNavBtn');
    if (glBtn) glBtn.textContent = uiLabel('btnGlossary', 'Glossary');
    const vfBtn = $('verifyNavBtn');
    if (vfBtn) vfBtn.textContent = uiLabel('btnVerifySource', 'Verify source');
    const jdBtn = $('juryDemoBtn');
    if (jdBtn) jdBtn.textContent = uiLabel('btnJuryDemo', 'Jury demo');
    const installBtn = $('pwaInstallBtn');
    if (installBtn) installBtn.textContent = uiLabel('btnInstall', 'Install app');
  }

  function toggleSimpleMode() {
    simpleMode = !simpleMode;
    localStorage.setItem('haqsetu_simple', String(simpleMode));
    document.body.classList.toggle('simple-mode', simpleMode);
    syncToolbarLabels();
  }

  function toggleHighContrast() {
    highContrast = !highContrast;
    localStorage.setItem('haqsetu_contrast', String(highContrast));
    document.body.classList.toggle('high-contrast', highContrast);
    syncToolbarLabels();
  }

  function ensureModal(id) {
    let modal = $(id);
    if (!modal) {
      modal = document.createElement('div');
      modal.id = id;
      modal.className = 'modalBackdrop noprint';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.onclick = (e) => {
        if (e.target === modal) modal.hidden = true;
      };
      document.body.append(modal);
    }
    return modal;
  }

  // 2. Client-side 24-Language Grievance Letter Generator (100% client-side, zero persistence)
  function fillTemplate(tplStr, vars) {
    return String(tplStr || '')
      .replace(/\{dest\}/g, vars.dest)
      .replace(/\{ref\}/g, vars.ref)
      .replace(/\{name\}/g, vars.name)
      .replace(/\{appId\}/g, vars.appId)
      .replace(/\{issue\}/g, vars.issue);
  }

  function renderGrievanceModal(issueId) {
    const r = issueId ? row(issueId) : rows[0];
    const modal = ensureModal('grievanceModal');
    const curLang = typeof lang === 'function' ? lang() : 0;
    let letterLang = reg ? reg.normalizeIdx(curLang) : ((curLang >= 0 && curLang < 24) ? curLang : 0);
    const refNums = (r && refs && refs[r[0]]) ? refs[r[0]] : (r ? [r[0]] : ['1']);
    const refStr = 'MahaDBT FAQ #' + refNums.join(', #');

    function getLocalizedIssueTitle(idx) {
      if (!r) return 'Scholarship Payment Failure';
      const v5Issue = ctx.v5IssueOf ? ctx.v5IssueOf(r[0]) : null;
      if (v5Issue && Array.isArray(v5Issue.titles)) {
        if (reg && reg.pick) return reg.pick(v5Issue.titles, idx).text;
        if (v5Issue.titles[idx]) return v5Issue.titles[idx];
      }
      return r[2];
    }

    function getGrievancePack(idx) {
      if (reg && reg.sectionPack) {
        return reg.sectionPack('grievance', idx);
      }
      return {
        fallback: idx > 0,
        data: {
          title: 'Grievance Representation Letter',
          subtitle: 'Prewritten formal letter using your portal status. Personal fields stay strictly inside this browser tab.',
          langLabel: 'Letter language:',
          nameLabel: 'Student Full Name:',
          appLabel: 'MahaDBT Application ID (optional / client-only):',
          issueLabel: 'Reported Issue Status:',
          copyBtn: 'Copy letter',
          printBtn: 'Print / Save PDF',
          closeBtn: 'Close',
          copiedStatus: 'Grievance letter copied to clipboard.',
          copyFallbackStatus: 'Clipboard access unavailable. Select and copy the letter text above.',
          template: 'To,\nThe Branch Manager / Institute Nodal Officer ({dest}),\n\nSubject: Request for verification and resolution of MahaDBT scholarship payment ({ref})\n\nRespected Sir/Madam,\n\nI am a MahaDBT scholarship applicant. My name is {name} and my application reference is {appId}.\n\nMy portal status currently shows: "{issue}" ({ref}). Kindly assist in verifying my Aadhaar NPCI mapping, KYC, or institute bank record so the scholarship disbursement can proceed smoothly.\n\nThanking you,\n{name}'
        }
      };
    }

    const initPack = getGrievancePack(letterLang);
    const tpl = initPack.data;
    const allLangs = reg ? reg.LANGUAGES : [{ idx: 0, name: 'English', native: 'English' }];
    const langOptsHtml = allLangs.map(m =>
      '<option value="' + m.idx + '">' + escHtml(m.native === m.name ? m.name : (m.native + ' (' + m.name + ')')) + '</option>'
    ).join('');

    modal.replaceChildren();
    const panel = document.createElement('div');
    panel.className = 'panel modalCard grievanceCard';
    const meta = reg ? reg.langMeta(letterLang) : { code: 'en', rtl: false };
    panel.lang = meta.code;
    panel.dir = meta.rtl ? 'rtl' : 'ltr';

    panel.innerHTML =
      '<div class="line">' +
        '<div>' +
          '<div class="eyebrow">HaqSetu · ' + escHtml(refStr) + '</div>' +
          '<h3 id="grievModalTitle">' + escHtml(tpl.title) + '</h3>' +
        '</div>' +
        '<button type="button" id="closeGrievanceTop" aria-label="Close">✕</button>' +
      '</div>' +
      '<p id="grievModalSub">' + escHtml(tpl.subtitle) + '</p>' +
      '<div id="grievNoticeBox"></div>' +
      '<div class="grievanceFormGrid">' +
        '<div class="formGroup"><label id="gLangLbl" for="gLangSel">' + escHtml(tpl.langLabel) + '</label>' +
          '<select id="gLangSel">' + langOptsHtml + '</select>' +
        '</div>' +
        '<div class="formGroup"><label id="gNameLbl" for="gName">' + escHtml(tpl.nameLabel) + '</label>' +
          '<input type="text" id="gName" autocomplete="off" placeholder="e.g. Asha Patil">' +
        '</div>' +
        '<div class="formGroup"><label id="gAppLbl" for="gAppId">' + escHtml(tpl.appLabel) + '</label>' +
          '<input type="text" id="gAppId" autocomplete="off" placeholder="e.g. Application ref (client-only)">' +
        '</div>' +
        '<div class="formGroup"><label id="gIssueLbl" for="gIssue">' + escHtml(tpl.issueLabel) + '</label>' +
          '<input type="text" id="gIssue" value="' + escHtml(getLocalizedIssueTitle(letterLang)) + '">' +
        '</div>' +
      '</div>' +
      '<pre class="letterPreview" id="letterText"></pre>' +
      '<div id="grievanceStatus" class="modalStatus" role="status" aria-live="polite"></div>' +
      '<div class="line" style="margin-top:16px">' +
        '<div class="flex">' +
          '<button type="button" class="primary" id="copyLetterBtn">' + escHtml(tpl.copyBtn) + '</button>' +
          '<button type="button" id="printLetterBtn">' + escHtml(tpl.printBtn) + '</button>' +
        '</div>' +
        '<button type="button" id="closeGrievanceBtn">' + escHtml(tpl.closeBtn) + '</button>' +
      '</div>';

    modal.append(panel);
    modal.hidden = false;

    const langSel = panel.querySelector('#gLangSel');
    const nameInput = panel.querySelector('#gName');
    const appIdInput = panel.querySelector('#gAppId');
    const issueInput = panel.querySelector('#gIssue');
    const previewEl = panel.querySelector('#letterText');
    const statusEl = panel.querySelector('#grievanceStatus');
    const noticeBox = panel.querySelector('#grievNoticeBox');

    langSel.value = String(letterLang);

    function updatePreview() {
      const pack = getGrievancePack(letterLang);
      const activeTpl = pack.data;
      const m = reg ? reg.langMeta(letterLang) : { code: 'en', rtl: false };
      panel.lang = m.code;
      panel.dir = m.rtl ? 'rtl' : 'ltr';
      previewEl.lang = m.code;
      previewEl.dir = m.rtl ? 'rtl' : 'ltr';

      panel.querySelector('#grievModalTitle').textContent = activeTpl.title;
      panel.querySelector('#grievModalSub').textContent = activeTpl.subtitle;
      panel.querySelector('#gLangLbl').textContent = activeTpl.langLabel;
      panel.querySelector('#gNameLbl').textContent = activeTpl.nameLabel;
      panel.querySelector('#gAppLbl').textContent = activeTpl.appLabel;
      panel.querySelector('#gIssueLbl').textContent = activeTpl.issueLabel;
      panel.querySelector('#copyLetterBtn').textContent = activeTpl.copyBtn;
      panel.querySelector('#printLetterBtn').textContent = activeTpl.printBtn;
      panel.querySelector('#closeGrievanceBtn').textContent = activeTpl.closeBtn;

      const destObj = (r && reg) ? reg.destLabel(r[1], letterLang) : { text: r ? r[1] : 'Bank / College', fallback: false };
      const isDraft = reg && reg.reviewStatus(letterLang) === 'draft_human_review';
      if (pack.fallback) {
        noticeBox.innerHTML = '<div class="fallbackBanner" role="status">Showing English fallback template where translations are unavailable.</div>';
      } else if (isDraft) {
        noticeBox.innerHTML = '<div class="draftNoticeBanner" role="status">' + escHtml(reg.draftNotice(letterLang)) + '</div>';
      } else {
        noticeBox.replaceChildren();
      }

      previewEl.textContent = fillTemplate(activeTpl.template, {
        dest: destObj.text,
        ref: refStr,
        name: nameInput.value.trim() || '[Student Name]',
        appId: appIdInput.value.trim() || '[Application ID]',
        issue: issueInput.value.trim() || getLocalizedIssueTitle(letterLang)
      });
    }

    langSel.onchange = () => {
      letterLang = reg ? reg.normalizeIdx(langSel.value) : (Number(langSel.value) || 0);
      issueInput.value = getLocalizedIssueTitle(letterLang);
      statusEl.textContent = '';
      updatePreview();
    };
    nameInput.oninput = updatePreview;
    appIdInput.oninput = updatePreview;
    issueInput.oninput = updatePreview;
    updatePreview();

    panel.querySelector('#copyLetterBtn').onclick = async () => {
      const text = previewEl.textContent;
      const activeTpl = getGrievancePack(letterLang).data;
      try {
        await navigator.clipboard.writeText(text);
        statusEl.textContent = activeTpl.copiedStatus;
      } catch {
        statusEl.textContent = activeTpl.copyFallbackStatus;
      }
    };

    panel.querySelector('#printLetterBtn').onclick = () => window.print();
    const closeFn = () => { modal.hidden = true; };
    panel.querySelector('#closeGrievanceBtn').onclick = closeFn;
    panel.querySelector('#closeGrievanceTop').onclick = closeFn;
  }

  // 3. Banking & Scholarship Terminology Glossary (24 Languages)
  function renderGlossaryModal() {
    const modal = ensureModal('glossaryModal');
    const curLang = typeof lang === 'function' ? lang() : 0;
    const meta = reg ? reg.langMeta(curLang) : { code: 'en', rtl: false };
    const pack = (reg && reg.sectionPack) ? reg.sectionPack('glossary', curLang) : { fallback: true, data: { title: 'Banking & scholarship glossary', subtitle: 'Plain-language meanings of portal terms.', closeBtn: 'Close', terms: [] } };
    const gd = pack.data;
    const isDraft = reg && reg.reviewStatus(curLang) === 'draft_human_review';

    modal.replaceChildren();
    const panel = document.createElement('div');
    panel.className = 'panel modalCard glossaryCard';
    panel.lang = meta.code;
    panel.dir = meta.rtl ? 'rtl' : 'ltr';
    panel.innerHTML =
      '<div class="line">' +
        '<div>' +
          '<div class="eyebrow">HaqSetu · Terminology</div>' +
          '<h3>' + escHtml(gd.title) + '</h3>' +
        '</div>' +
        '<button type="button" id="closeGlossaryTop" aria-label="Close">✕</button>' +
      '</div>' +
      '<p>' + escHtml(gd.subtitle) + '</p>' +
      (pack.fallback
        ? '<div class="fallbackBanner" role="status">Showing English fallback glossary for ' + escHtml(reg ? reg.langName(curLang) : '') + '.</div>'
        : (isDraft ? '<div class="draftNoticeBanner" role="status">' + escHtml(reg.draftNotice(curLang)) + '</div>' : '')) +
      '<div class="glossaryList">' +
        (gd.terms || []).map(([term, desc]) =>
          '<div class="glossaryItem"><b>' + escHtml(term) + '</b><p>' + escHtml(desc) + '</p></div>'
        ).join('') +
      '</div>' +
      '<div style="margin-top:16px;text-align:right">' +
        '<button type="button" class="primary" id="closeGlossaryBtn">' + escHtml(gd.closeBtn) + '</button>' +
      '</div>';

    modal.append(panel);
    modal.hidden = false;
    const closeFn = () => { modal.hidden = true; };
    panel.querySelector('#closeGlossaryBtn').onclick = closeFn;
    panel.querySelector('#closeGlossaryTop').onclick = closeFn;
  }

  // 4. Official Source Verification Centre (24 Languages)
  function renderVerificationCentre() {
    const modal = ensureModal('verificationModal');
    const curLang = typeof lang === 'function' ? lang() : 0;
    const meta = reg ? reg.langMeta(curLang) : { code: 'en', rtl: false };
    const pack = (reg && reg.sectionPack) ? reg.sectionPack('verify', curLang) : { fallback: false, data: { title: 'Official source verification centre', subtitle: 'All 28 issue guides trace directly to published MahaDBT FAQ rows with no fabricated policies or timelines.', closeBtn: 'Close' } };
    const vd = pack.data;
    const totalFaqRefs = refs
      ? Object.values(refs).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0)
      : 48;
    const issueMappingRows = rows.map(r => {
      const mapped = (refs && refs[r[0]]) ? refs[r[0]].map(n => '#' + n).join(', ') : '#' + r[0];
      const v5i = ctx.v5IssueOf ? ctx.v5IssueOf(r[0]) : null;
      const locTitle = (v5i && v5i.titles && reg && reg.pick) ? reg.pick(v5i.titles, curLang).text : r[2];
      const destObj = reg ? reg.destLabel(r[1], curLang) : { text: r[1] };
      return '<tr><td>#' + escHtml(r[0]) + '</td><td>' + escHtml(locTitle) + (curLang !== 0 && locTitle !== r[2] ? '<br><small>' + escHtml(r[2]) + '</small>' : '') + '</td><td>' + escHtml(destObj.text) + '</td><td>' + escHtml(mapped) + '</td></tr>';
    }).join('');

    modal.replaceChildren();
    const panel = document.createElement('div');
    panel.className = 'panel modalCard verifyCard';
    panel.lang = meta.code;
    panel.dir = meta.rtl ? 'rtl' : 'ltr';
    panel.innerHTML =
      '<div class="line">' +
        '<div>' +
          '<div class="eyebrow">HaqSetu · Source Audit</div>' +
          '<h3>' + escHtml(vd.title) + '</h3>' +
        '</div>' +
        '<button type="button" id="closeVerifyTop" aria-label="Close">✕</button>' +
      '</div>' +
      '<p>' + escHtml(vd.subtitle) + '</p>' +
      '<div class="verificationInfo">' +
        '<p><b>Primary source:</b> Maharashtra MahaDBT Portal FAQ &amp; Grievance Guidelines (<a href="https://mahadbt.maharashtra.gov.in/Grievance/Faqdetails" target="_blank" rel="noopener">Official portal ↗</a>)</p>' +
        '<p><b>Coverage:</b> ' + rows.length + ' canonical guides covering ' + totalFaqRefs + ' official FAQ failure rows across 24 languages.</p>' +
        '<p><b>AI model compliance:</b> BharatGen <code>param2-embedding</code> is the sole runtime model. Zero LLMs, zero external translation APIs, zero server query logging.</p>' +
        '<p><b>Catalog review date:</b> December 2026</p>' +
      '</div>' +
      '<div class="verifyTableWrap">' +
        '<table class="dataTable"><thead><tr><th>ID</th><th>Canonical guide</th><th>Office</th><th>FAQ rows</th></tr></thead>' +
        '<tbody>' + issueMappingRows + '</tbody></table>' +
      '</div>' +
      '<div style="margin-top:16px;text-align:right">' +
        '<button type="button" class="primary" id="closeVerifyBtn">' + escHtml(vd.closeBtn) + '</button>' +
      '</div>';

    modal.append(panel);
    modal.hidden = false;
    const closeFn = () => { modal.hidden = true; };
    panel.querySelector('#closeVerifyBtn').onclick = closeFn;
    panel.querySelector('#closeVerifyTop').onclick = closeFn;
  }

  // 5. Accessible Jury Demonstration Mode (no window.alert)
  function startJuryDemo() {
    location.hash = 'judge';
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    let bar = $('juryStatusBanner');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'juryStatusBanner';
      bar.className = 'detectedLangBanner noprint';
      bar.setAttribute('role', 'status');
      const judgeMain = $('judge');
      if (judgeMain) judgeMain.prepend(bar);
    }
    bar.replaceChildren();
    const txt = document.createElement('span');
    txt.textContent = 'Jury demonstration view active · Showing V6.2 measured 3-method & 24-language Param 2 benchmarks alongside preserved V3/V4 archives.';
    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'linkBtn';
    exitBtn.textContent = 'Exit jury mode';
    exitBtn.onclick = () => {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      bar.remove();
      location.hash = 'guide';
    };
    bar.append(txt, exitBtn);
  }

  function initV7Navigation() {
    const menuBtn = $('menuBtn');
    const drawer = $('left-menu-drawer');
    const backdrop = $('drawerBackdrop');
    const closeBtn = $('drawerCloseBtn');

    function openDrawer() {
      if (!drawer || !backdrop) return;
      drawer.hidden = false;
      backdrop.hidden = false;
      void drawer.offsetWidth;
      drawer.classList.add('is-open');
      backdrop.classList.add('is-open');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
      const firstAction = $('dropJuryBtn');
      if (firstAction) firstAction.focus();
    }

    function closeDrawer() {
      if (!drawer || !backdrop) return;
      drawer.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      if (menuBtn) {
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.focus();
      }
      setTimeout(() => {
        if (!drawer.classList.contains('is-open')) {
          drawer.hidden = true;
          backdrop.hidden = true;
        }
      }, 280);
    }

    if (menuBtn) {
      menuBtn.onclick = (e) => {
        e.stopPropagation();
        if (drawer && drawer.classList.contains('is-open')) {
          closeDrawer();
        } else {
          openDrawer();
        }
      };
    }

    if (closeBtn) {
      closeBtn.onclick = (e) => {
        e.stopPropagation();
        closeDrawer();
      };
    }

    if (backdrop) {
      backdrop.onclick = (e) => {
        e.stopPropagation();
        closeDrawer();
      };
    }

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer && drawer.classList.contains('is-open')) {
        closeDrawer();
      }
    });

    const dropSimpleBtn = $('dropSimpleBtn');
    if (dropSimpleBtn) {
      dropSimpleBtn.onclick = () => {
        toggleSimpleMode();
        syncNavStates();
      };
    }

    const dropContrastBtn = $('dropContrastBtn');
    if (dropContrastBtn) {
      dropContrastBtn.onclick = () => {
        toggleHighContrast();
        syncNavStates();
      };
    }

    const dropGlossaryBtn = $('dropGlossaryBtn');
    if (dropGlossaryBtn) {
      dropGlossaryBtn.onclick = () => {
        closeDrawer();
        renderGlossaryModal();
      };
    }

    const dropVerifyBtn = $('dropVerifyBtn');
    if (dropVerifyBtn) {
      dropVerifyBtn.onclick = () => {
        closeDrawer();
        renderVerificationCentre();
      };
    }

    const dropJuryBtn = $('dropJuryBtn');
    if (dropJuryBtn) {
      dropJuryBtn.onclick = () => {
        closeDrawer();
        startJuryDemo();
      };
    }

    function syncNavStates() {
      if (dropSimpleBtn) {
        dropSimpleBtn.setAttribute('aria-pressed', String(simpleMode));
        dropSimpleBtn.classList.toggle('is-active', simpleMode);
        const span = dropSimpleBtn.querySelector('span');
        if (span) span.textContent = (simpleMode ? 'Standard view' : 'Simple mode');
        else dropSimpleBtn.textContent = (simpleMode ? 'Standard view' : 'Simple mode');
      }
      if (dropContrastBtn) {
        dropContrastBtn.setAttribute('aria-pressed', String(highContrast));
        dropContrastBtn.classList.toggle('is-active', highContrast);
        const span = dropContrastBtn.querySelector('span');
        if (span) span.textContent = (highContrast ? 'Normal contrast' : 'High contrast');
        else dropContrastBtn.textContent = (highContrast ? 'Normal contrast' : 'High contrast');
      }
      if (dropGlossaryBtn) {
        const span = dropGlossaryBtn.querySelector('span');
        if (span) span.textContent = uiLabel('btnGlossary', 'Glossary');
        else dropGlossaryBtn.textContent = uiLabel('btnGlossary', 'Glossary');
      }
      if (dropVerifyBtn) {
        const span = dropVerifyBtn.querySelector('span');
        if (span) span.textContent = uiLabel('btnVerifySource', 'Verify source');
        else dropVerifyBtn.textContent = uiLabel('btnVerifySource', 'Verify source');
      }
      if (dropJuryBtn) {
        const span = dropJuryBtn.querySelector('span');
        if (span) span.textContent = uiLabel('btnJuryDemo', 'Jury demo');
        else dropJuryBtn.textContent = uiLabel('btnJuryDemo', 'Jury demo');
      }
      const installBtn = $('pwaInstallBtn');
      if (installBtn) installBtn.textContent = uiLabel('btnInstall', 'Install app');
    }

    ctx.syncNavStates = syncNavStates;
    ctx.closeDrawer = closeDrawer;
    syncNavStates();
  }

  function syncToolbarLabels() {
    if (ctx.syncNavStates) ctx.syncNavStates();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initV7Navigation);
  } else {
    initV7Navigation();
  }

  return {
    renderGrievanceModal,
    renderGlossaryModal,
    renderVerificationCentre,
    toggleSimpleMode,
    toggleHighContrast,
    syncToolbarLabels
  };
}
