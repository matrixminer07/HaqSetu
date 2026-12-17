"""Build & compile static translation files in haqsetu-v5/src/locales/ into data_v5.json and translations_ui.json."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'src'
LOCALES_DIR = SRC / 'locales'
DATA_V5_PATH = SRC / 'data_v5.json'
TRANS_UI_PATH = SRC / 'translations_ui.json'

LANG_META = [
    (0, 'en', 'English', 'English', False, 'verified'),
    (1, 'hi', 'Hindi', 'हिन्दी', False, 'verified'),
    (2, 'mr', 'Marathi', 'मराठी', False, 'verified'),
    (3, 'te', 'Telugu', 'తెలుగు', False, 'verified'),
    (4, 'bn', 'Bengali', 'বাংলা', False, 'draft_human_review'),
    (5, 'gu', 'Gujarati', 'ગુજરાતી', False, 'draft_human_review'),
    (6, 'ta', 'Tamil', 'தமிழ்', False, 'draft_human_review'),
    (7, 'kn', 'Kannada', 'ಕನ್ನಡ', False, 'draft_human_review'),
    (8, 'ml', 'Malayalam', 'മലയാളം', False, 'draft_human_review'),
    (9, 'pa', 'Punjabi', 'ਪੰਜਾਬੀ', False, 'draft_human_review'),
    (10, 'or', 'Odia', 'ଓଡ଼ିଆ', False, 'draft_human_review'),
    (11, 'as', 'Assamese', 'অসমীয়া', False, 'draft_human_review'),
    (12, 'ur', 'Urdu', 'اردو', True, 'draft_human_review'),
    (13, 'ks', 'Kashmiri', 'कॉशुर / کٲشُر', True, 'draft_human_review'),
    (14, 'sd', 'Sindhi', 'سنڌي', True, 'draft_human_review'),
    (15, 'sa', 'Sanskrit', 'संस्कृतम्', False, 'draft_human_review'),
    (16, 'ne', 'Nepali', 'नेपाली', False, 'draft_human_review'),
    (17, 'kok', 'Konkani', 'कोंकणी', False, 'draft_human_review'),
    (18, 'mai', 'Maithili', 'मैथिली', False, 'draft_human_review'),
    (19, 'mni', 'Manipuri', 'মৈতৈলোন', False, 'draft_human_review'),
    (20, 'brx', 'Bodo', 'बड़ो', False, 'draft_human_review'),
    (21, 'doi', 'Dogri', 'डोगरी', False, 'draft_human_review'),
    (22, 'sat', 'Santali', 'संताली / ᱥᱟᱱᱛᱟᱲᱤ', False, 'draft_human_review'),
    (23, 'hi-Latn', 'Hinglish', 'Hinglish', False, 'draft_human_review'),
]

QUESTION_GROUPS = {
    'Q0': ['1'],
    'Q1': ['3'],
    'Q2': ['4'],
    'Q3': ['6'],
    'Q4': ['11'],
    'Q5': ['12'],
    'Q6': ['43'],
    'Q7': ['51'],
    'Q8': ['54'],
    'Q9': ['55'],
    'Q10': ['59'],
    'Q11': ['60'],
    'Q12': ['2', '7', '8', '14', '15', '22', '30', '33', '44'],
    'Q13': ['19', '26', '49'],
    'Q14': ['42', '45', '46', '57'],
}


def compile_all():
    d5 = json.loads(DATA_V5_PATH.read_text(encoding='utf8'))
    locale_by_idx = {}
    for idx, code, name, native, rtl, rev in LANG_META:
        p = LOCALES_DIR / f'{idx:02d}_{code}.json'
        if p.exists():
            locale_by_idx[idx] = json.loads(p.read_text(encoding='utf8'))

    # Update data_v5.json groups & issues cleanly (preserving 0..3 strictly)
    d5['reviewStatus'] = {str(idx): locale_by_idx[idx].get('reviewStatus', rev) if idx in locale_by_idx else rev for idx, code, name, native, rtl, rev in LANG_META}

    for g in d5['groups']:
        gid = g['id']
        for idx in range(4, 24):
            loc = locale_by_idx.get(idx)
            if loc and gid in loc.get('v5', {}).get('groups', {}):
                g['labels'][idx] = loc['v5']['groups'][gid]['label']
                g['descs'][idx] = loc['v5']['groups'][gid]['desc']

    for iid, item in d5['issues'].items():
        dest = item['dest']
        q_key = next(qk for qk, ids in QUESTION_GROUPS.items() if iid in ids)
        for idx in range(4, 24):
            loc = locale_by_idx.get(idx)
            if not loc:
                continue
            v5l = loc.get('v5', {})
            iss = v5l.get('issues', {}).get(iid)
            if not iss:
                continue
            item['titles'][idx] = iss['title']
            item['explanations'][idx] = iss['explanation']
            item['actions'][idx] = iss['action']
            item['contact'][idx] = v5l['contacts'][dest]
            item['questions'][idx] = v5l['questions'][q_key]
            item['steps'][0][idx] = v5l['stepsGlobal']['step0']
            item['steps'][1][idx] = iss['action']
            item['steps'][2][idx] = v5l['stepsGlobal']['step2']
            for ci in range(3):
                item['checklist'][ci][idx] = v5l['checklists'][dest][ci]

    DATA_V5_PATH.write_text(json.dumps(d5, ensure_ascii=False, indent=2) + '\n', encoding='utf8')

    # Compile translations_ui.json across all available locales 0..23
    ui_bundle = {
        'languages': [
            {
                'idx': idx,
                'code': code,
                'name': name,
                'native': native,
                'rtl': rtl,
                'reviewStatus': locale_by_idx[idx].get('reviewStatus', rev) if idx in locale_by_idx else rev,
                'complete': idx in locale_by_idx,
            }
            for idx, code, name, native, rtl, rev in LANG_META
        ],
        'locales': {
            str(idx): {
                'reviewStatus': loc.get('reviewStatus', 'draft_human_review'),
                'ui': loc['ui'],
                'pocket': loc['pocket'],
                'grievance': loc['grievance'],
                'glossary': loc['glossary'],
                'verify': loc['verify'],
            }
            for idx, loc in sorted(locale_by_idx.items())
        },
    }
    TRANS_UI_PATH.write_text(json.dumps(ui_bundle, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    print(f'Compiled {len(locale_by_idx)}/24 locales into data_v5.json and translations_ui.json')


if __name__ == '__main__':
    compile_all()
