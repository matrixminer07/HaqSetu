/* HaqSetu V6.2 · Centralized 24-Language Registry, Compiled Translations & Explicit English Fallback */
(function (root) {
  const LANGUAGES = [
    { idx: 0, code: 'en', name: 'English', native: 'English', rtl: false, reviewStatus: 'verified', complete: true, coverage: 'full' },
    { idx: 1, code: 'hi', name: 'Hindi', native: 'हिन्दी', rtl: false, reviewStatus: 'verified', complete: true, coverage: 'full' },
    { idx: 2, code: 'mr', name: 'Marathi', native: 'मराठी', rtl: false, reviewStatus: 'verified', complete: true, coverage: 'full' },
    { idx: 3, code: 'te', name: 'Telugu', native: 'తెలుగు', rtl: false, reviewStatus: 'verified', complete: true, coverage: 'full' },
    { idx: 4, code: 'bn', name: 'Bengali', native: 'বাংলা', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 5, code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 6, code: 'ta', name: 'Tamil', native: 'தமிழ்', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 7, code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 8, code: 'ml', name: 'Malayalam', native: 'മലയാളം', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 9, code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 10, code: 'or', name: 'Odia', native: 'ଓଡ଼ିଆ', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 11, code: 'as', name: 'Assamese', native: 'অসমীয়া', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 12, code: 'ur', name: 'Urdu', native: 'اردو', rtl: true, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 13, code: 'ks', name: 'Kashmiri', native: 'कॉशुर / کٲشُر', rtl: true, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 14, code: 'sd', name: 'Sindhi', native: 'سنڌي', rtl: true, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 15, code: 'sa', name: 'Sanskrit', native: 'संस्कृतम्', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 16, code: 'ne', name: 'Nepali', native: 'नेपाली', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 17, code: 'kok', name: 'Konkani', native: 'कोंकणी', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 18, code: 'mai', name: 'Maithili', native: 'मैथिली', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 19, code: 'mni', name: 'Manipuri', native: 'মৈতৈলোন', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 20, code: 'brx', name: 'Bodo', native: 'बड़ो', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 21, code: 'doi', name: 'Dogri', native: 'डोगरी', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 22, code: 'sat', name: 'Santali', native: 'संताली / ᱥᱟᱱᱛᱟᱲᱤ', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' },
    { idx: 23, code: 'hi-Latn', name: 'Hinglish', native: 'Hinglish', rtl: false, reviewStatus: 'draft_human_review', complete: true, coverage: 'draft' }
  ];

  let _locales = {};

  function setTranslations(uiTrans) {
    if (!uiTrans || typeof uiTrans !== 'object') return;
    if (uiTrans.locales && typeof uiTrans.locales === 'object') {
      _locales = uiTrans.locales;
    }
    if (Array.isArray(uiTrans.languages)) {
      uiTrans.languages.forEach(item => {
        if (!item || typeof item.idx !== 'number') return;
        const target = LANGUAGES[item.idx];
        if (target) {
          target.reviewStatus = item.reviewStatus || target.reviewStatus;
          target.complete = Boolean(item.complete);
          target.coverage = target.reviewStatus === 'verified' ? 'full' : (target.complete ? 'draft' : 'english_fallback');
        }
      });
    }
  }

  const GREET_OFFICER_BASE = [
    'Hello, my MahaDBT scholarship payment showed this status. Could you please help check this?',
    'नमस्ते, मेरी MahaDBT छात्रवृत्ति के भुगतान में यह स्थिति दिखी है। कृपया इसे जाँचने में मदद करें।',
    'नमस्कार, माझ्या MahaDBT शिष्यवृत्ती देयकात ही स्थिती दिसत आहे. कृपया ती तपासण्यास मदत कराल का?',
    'నమస్కారం, నా MahaDBT స్కాలర్‌షిప్ చెల్లింపులో ఈ స్థితి కనిపించింది. దయచేసి దీన్ని తనిఖీ చేయగలరా?'
  ];

  const DEST_LABELS_BASE = {
    Bank: ['Bank branch', 'बैंक शाखा', 'बँक शाखा', 'బ్యాంకు శాఖ'],
    College: ['College scholarship desk', 'कॉलेज छात्रवृत्ति डेस्क', 'महाविद्यालय शिष्यवृत्ती कक्ष', 'కళాశాల స్కాలర్‌షిప్ డెస్క్'],
    Profile: ['MahaDBT portal profile', 'MahaDBT पोर्टल प्रोफ़ाइल', 'MahaDBT पोर्टल प्रोफाइल', 'MahaDBT పోర్టల్ ప్రొఫైల్']
  };

  const OFFICER_CARD_HEADER_BASE = [
    'Show to officer',
    'अधिकारी को दिखाएँ',
    'अधिकाऱ्याला दाखवा',
    'అధికారికి చూపించండి'
  ];

  function normalizeIdx(idx) {
    const n = Number(idx);
    if (!Number.isInteger(n) || n < 0 || n >= LANGUAGES.length) return 0;
    return n;
  }

  function langMeta(idx) {
    return LANGUAGES[normalizeIdx(idx)];
  }

  function langName(idx) {
    const m = langMeta(idx);
    return m.native === m.name ? m.name : (m.native + ' (' + m.name + ')');
  }

  function hasText(v) {
    return typeof v === 'string' && v.trim().length > 0;
  }

  function getLocale(idx) {
    return _locales[String(normalizeIdx(idx))] || null;
  }

  function reviewStatus(idx) {
    const i = normalizeIdx(idx);
    const loc = getLocale(i);
    if (loc && loc.reviewStatus) return loc.reviewStatus;
    return langMeta(i).reviewStatus || (i < 4 ? 'verified' : 'draft_human_review');
  }

  // Pick curated string for langIdx; ALWAYS fall back strictly to English (index 0), never Hindi (index 1).
  function pick(arr, langIdx, onFallback) {
    const idx = normalizeIdx(langIdx);
    if (!Array.isArray(arr) || !arr.length) {
      return { text: '', fallback: false };
    }
    const candidate = arr[idx];
    if (hasText(candidate)) {
      return { text: candidate, fallback: false };
    }
    const en = hasText(arr[0]) ? arr[0] : '';
    const didFallback = idx !== 0 && hasText(en);
    if (didFallback && typeof onFallback === 'function') {
      onFallback(idx);
    }
    return { text: en, fallback: didFallback };
  }

  // Resolve keyed UI string from compiled translations_ui.json, falling back strictly to English ('0').
  function uiStr(key, langIdx, onFallback) {
    const idx = normalizeIdx(langIdx);
    const loc = _locales[String(idx)];
    const enLoc = _locales['0'];
    if (key === 'reviewDraftBanner') {
      return (loc && loc.ui && hasText(loc.ui[key])) ? loc.ui[key] : '';
    }
    if (loc && loc.ui && hasText(loc.ui[key])) {
      return loc.ui[key];
    }
    const en = (enLoc && enLoc.ui && hasText(enLoc.ui[key])) ? enLoc.ui[key] : '';
    if (idx !== 0 && hasText(en) && typeof onFallback === 'function') {
      onFallback(idx);
    }
    return en;
  }

  function sectionPack(section, langIdx, onFallback) {
    const idx = normalizeIdx(langIdx);
    const loc = _locales[String(idx)];
    const enLoc = _locales['0'];
    const enSec = (enLoc && enLoc[section]) ? enLoc[section] : {};
    const curSec = (loc && loc[section]) ? loc[section] : {};
    const merged = {};
    let fallbackUsed = false;
    const keys = new Set([...Object.keys(enSec), ...Object.keys(curSec)]);
    keys.forEach(k => {
      if (k === 'terms') {
        const curTerms = Array.isArray(curSec.terms) ? curSec.terms : [];
        const enTerms = Array.isArray(enSec.terms) ? enSec.terms : [];
        if (curTerms.length === enTerms.length && curTerms.every(t => Array.isArray(t) && hasText(t[0]) && hasText(t[1]))) {
          merged.terms = curTerms;
        } else {
          merged.terms = enTerms;
          if (idx !== 0 && enTerms.length) fallbackUsed = true;
        }
      } else if (hasText(curSec[k])) {
        merged[k] = curSec[k];
      } else {
        merged[k] = enSec[k] || '';
        if (idx !== 0 && hasText(enSec[k])) fallbackUsed = true;
      }
    });
    if (fallbackUsed && typeof onFallback === 'function') {
      onFallback(idx);
    }
    return { data: merged, fallback: fallbackUsed };
  }

  function greetOfficer(idx, onFallback) {
    const i = normalizeIdx(idx);
    const loc = getLocale(i);
    if (loc && loc.pocket && hasText(loc.pocket.greetOfficer)) {
      return { text: loc.pocket.greetOfficer, fallback: false };
    }
    return pick(GREET_OFFICER_BASE, i, onFallback);
  }

  function destLabel(destKey, idx, onFallback) {
    const i = normalizeIdx(idx);
    const loc = getLocale(i);
    const keyMap = { Bank: 'destBank', College: 'destCollege', Profile: 'destProfile' };
    const pKey = keyMap[destKey];
    if (pKey && loc && loc.pocket && hasText(loc.pocket[pKey])) {
      return { text: loc.pocket[pKey], fallback: false };
    }
    const map = DEST_LABELS_BASE[destKey] || [destKey || 'Office'];
    return pick(map, i, onFallback);
  }

  function showToOfficerLabel(idx, onFallback) {
    const i = normalizeIdx(idx);
    const loc = getLocale(i);
    if (loc && loc.pocket && hasText(loc.pocket.showToOfficer)) {
      return { text: loc.pocket.showToOfficer, fallback: false };
    }
    return pick(OFFICER_CARD_HEADER_BASE, i, onFallback);
  }

  function draftNotice(idx) {
    const i = normalizeIdx(idx);
    if (reviewStatus(i) !== 'draft_human_review') return '';
    const custom = uiStr('reviewDraftBanner', i);
    if (hasText(custom)) return custom;
    return 'Draft localization in ' + langName(i) + ' — prepared for human linguistic review; official MahaDBT rules remain authoritative.';
  }

  function fallbackNotice(idx, didFallback = false) {
    const i = normalizeIdx(idx);
    if (didFallback && i !== 0) {
      return 'Showing explicit English fallback on fields where ' + langName(i) + ' text is unavailable.';
    }
    return draftNotice(i);
  }

  root.HAQSETU_I18N = {
    LANGUAGES,
    setTranslations,
    getLocale,
    normalizeIdx,
    langMeta,
    langName,
    reviewStatus,
    pick,
    uiStr,
    sectionPack,
    greetOfficer,
    destLabel,
    showToOfficerLabel,
    draftNotice,
    fallbackNotice
  };
})(typeof window !== 'undefined' ? window : globalThis);
