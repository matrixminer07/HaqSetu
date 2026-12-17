/* HaqSetu V6.1 · Centralized 24-Language Registry & Explicit English Fallback */
(function (root) {
  const LANGUAGES = [
    { idx: 0, code: 'en', name: 'English', native: 'English', rtl: false, coverage: 'full' },
    { idx: 1, code: 'hi', name: 'Hindi', native: 'हिन्दी', rtl: false, coverage: 'full' },
    { idx: 2, code: 'mr', name: 'Marathi', native: 'मराठी', rtl: false, coverage: 'full' },
    { idx: 3, code: 'te', name: 'Telugu', native: 'తెలుగు', rtl: false, coverage: 'full' },
    { idx: 4, code: 'bn', name: 'Bengali', native: 'বাংলা', rtl: false, coverage: 'partial' },
    { idx: 5, code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', rtl: false, coverage: 'english_fallback' },
    { idx: 6, code: 'ta', name: 'Tamil', native: 'தமிழ்', rtl: false, coverage: 'english_fallback' },
    { idx: 7, code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', rtl: false, coverage: 'english_fallback' },
    { idx: 8, code: 'ml', name: 'Malayalam', native: 'മലയാളം', rtl: false, coverage: 'english_fallback' },
    { idx: 9, code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', rtl: false, coverage: 'english_fallback' },
    { idx: 10, code: 'or', name: 'Odia', native: 'ଓଡ଼ିଆ', rtl: false, coverage: 'english_fallback' },
    { idx: 11, code: 'as', name: 'Assamese', native: 'অসমীয়া', rtl: false, coverage: 'english_fallback' },
    { idx: 12, code: 'ur', name: 'Urdu', native: 'اردو', rtl: true, coverage: 'english_fallback' },
    { idx: 13, code: 'ks', name: 'Kashmiri', native: 'कॉशुर / کٲشُر', rtl: true, coverage: 'english_fallback' },
    { idx: 14, code: 'sd', name: 'Sindhi', native: 'سنڌي', rtl: true, coverage: 'english_fallback' },
    { idx: 15, code: 'sa', name: 'Sanskrit', native: 'संस्कृतम्', rtl: false, coverage: 'english_fallback' },
    { idx: 16, code: 'ne', name: 'Nepali', native: 'नेपाली', rtl: false, coverage: 'english_fallback' },
    { idx: 17, code: 'kok', name: 'Konkani', native: 'कोंकणी', rtl: false, coverage: 'english_fallback' },
    { idx: 18, code: 'mai', name: 'Maithili', native: 'मैथिली', rtl: false, coverage: 'english_fallback' },
    { idx: 19, code: 'mni', name: 'Manipuri', native: 'মৈতৈলোন', rtl: false, coverage: 'english_fallback' },
    { idx: 20, code: 'brx', name: 'Bodo', native: 'बड़ो', rtl: false, coverage: 'english_fallback' },
    { idx: 21, code: 'doi', name: 'Dogri', native: 'डोगरी', rtl: false, coverage: 'english_fallback' },
    { idx: 22, code: 'sat', name: 'Santali', native: 'संताली / ᱥᱟᱱᱛᱟᱲᱤ', rtl: false, coverage: 'english_fallback' },
    { idx: 23, code: 'hi-Latn', name: 'Hinglish', native: 'Hinglish', rtl: false, coverage: 'english_fallback' }
  ];

  const GREET_OFFICER = [
    'Hello, my MahaDBT scholarship payment showed this status. Could you please help check this?',
    'नमस्ते, मेरी MahaDBT छात्रवृत्ति के भुगतान में यह स्थिति दिखी है। कृपया इसे जाँचने में मदद करें।',
    'नमस्कार, माझ्या MahaDBT शिष्यवृत्ती देयकात ही स्थिती दिसत आहे. कृपया ती तपासण्यास मदत कराल का?',
    'నమస్కారం, నా MahaDBT స్కాలర్‌షిప్ చెల్లింపులో ఈ స్థితి కనిపించింది. దయచేసి దీన్ని తనిఖీ చేయగలరా?'
  ];

  const DEST_LABELS = {
    Bank: ['Bank branch', 'बैंक शाखा', 'बँक शाखा', 'బ్యాంకు శాఖ'],
    College: ['College scholarship desk', 'कॉलेज छात्रवृत्ति डेस्क', 'महाविद्यालय शिष्यवृत्ती कक्ष', 'కళాశాల స్కాలర్‌షిప్ డెస్క్'],
    Profile: ['MahaDBT portal profile', 'MahaDBT पोर्टल प्रोफ़ाइल', 'MahaDBT पोर्टल प्रोफाइल', 'MahaDBT పోర్టల్ ప్రొఫైల్']
  };

  const OFFICER_CARD_HEADER = [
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

  function greetOfficer(idx, onFallback) {
    return pick(GREET_OFFICER, idx, onFallback);
  }

  function destLabel(destKey, idx, onFallback) {
    const map = DEST_LABELS[destKey] || [destKey || 'Office'];
    return pick(map, idx, onFallback);
  }

  function showToOfficerLabel(idx, onFallback) {
    return pick(OFFICER_CARD_HEADER, idx, onFallback);
  }

  function fallbackNotice(idx) {
    const m = langMeta(idx);
    if (m.coverage === 'full') return '';
    if (m.coverage === 'partial') {
      return 'Partial translation for ' + langName(idx) + ': 4 draft titles/explanations/actions are localized; remaining headings, checklists, and guides are shown in English fallback.';
    }
    return 'Showing English fallback: ' + langName(idx) + ' translations are not yet complete for MahaDBT guidance. Language detection and Param 2 semantic search remain active.';
  }

  root.HAQSETU_I18N = {
    LANGUAGES,
    normalizeIdx,
    langMeta,
    langName,
    pick,
    greetOfficer,
    destLabel,
    showToOfficerLabel,
    fallbackNotice
  };
})(typeof window !== 'undefined' ? window : globalThis);
