"""Translation completeness & authenticity validator for HaqSetu V6.2."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCALES = ROOT / 'src' / 'locales'

EXPECTED_ISSUE_IDS = [
    '1', '3', '4', '6', '11', '12', '43', '51', '54', '55', '59', '60', '2',
    '7', '8', '14', '15', '19', '22', '26', '30', '33', '42', '44', '45', '46', '49', '57'
]

SCRIPT_RANGES = {
    'bn': r'[\u0980-\u09ff]',
    'gu': r'[\u0a80-\u0aff]',
    'ta': r'[\u0b80-\u0bff]',
    'kn': r'[\u0c80-\u0cff]',
    'ml': r'[\u0d00-\u0d7f]',
    'pa': r'[\u0a00-\u0a7f]',
    'or': r'[\u0b00-\u0b7f]',
    'as': r'[\u0980-\u09ff]',
    'ur': r'[\u0600-\u06ff]',
    'ks': r'[\u0600-\u06ff\u0900-\u097f]',
    'sd': r'[\u0600-\u06ff]',
    'sa': r'[\u0900-\u097f]',
    'ne': r'[\u0900-\u097f]',
    'kok': r'[\u0900-\u097f]',
    'mai': r'[\u0900-\u097f]',
    'mni': r'[\u0980-\u09ff\uabc0-\uabff]',
    'brx': r'[\u0900-\u097f]',
    'doi': r'[\u0900-\u097f]',
    'sat': r'[\u1c50-\u1c7f\u0900-\u097f]',
    'hi-Latn': r'[A-Za-z]',
}

ALLOW_IDENTICAL_KEYS = {'step6'}  # 'Pocket Pass'


def flatten_strings(obj, prefix=''):
    if isinstance(obj, str):
        yield prefix, obj
    elif isinstance(obj, list):
        for i, item in enumerate(obj):
            yield from flatten_strings(item, f'{prefix}[{i}]')
    elif isinstance(obj, dict):
        for k, v in obj.items():
            yield from flatten_strings(v, f'{prefix}.{k}' if prefix else k)


def main():
    en = json.loads((LOCALES / '00_en.json').read_text(encoding='utf8'))
    hi = json.loads((LOCALES / '01_hi.json').read_text(encoding='utf8'))
    en_map = dict(flatten_strings(en))
    hi_map = dict(flatten_strings(hi))

    locale_files = sorted(LOCALES.glob('*.json'))
    errors = []
    report = []

    for lf in locale_files:
        data = json.loads(lf.read_text(encoding='utf8'))
        idx = data['idx']
        code = data['code']
        rev = data.get('reviewStatus')
        dmap = dict(flatten_strings(data))

        missing = []
        empty = []
        dups = []

        for k in en_map:
            if k in ('idx', 'code', 'name', 'native', 'rtl', 'reviewStatus'):
                continue
            if k == 'ui.reviewDraftBanner':
                if idx >= 4 and not dmap.get(k, '').strip():
                    empty.append(k)
                continue
            if k not in dmap:
                missing.append(k)
                continue
            val = dmap[k].strip()
            if not val:
                empty.append(k)
                continue
            if idx >= 4 and k.split('.')[-1] not in ALLOW_IDENTICAL_KEYS:
                if val == en_map[k].strip() or val == hi_map[k].strip():
                    dups.append((k, val))

        if idx >= 4 and rev != 'draft_human_review':
            errors.append(f'{lf.name}: reviewStatus must be draft_human_review')

        if set(data.get('v5', {}).get('issues', {}).keys()) != set(EXPECTED_ISSUE_IDS):
            errors.append(f'{lf.name}: missing issue IDs')

        if idx >= 4:
            pat = SCRIPT_RANGES.get(code)
            if pat:
                sample_title = data['v5']['issues']['1']['title']
                if not re.search(pat, sample_title):
                    errors.append(f'{lf.name}: issue #1 title does not use expected script {pat}: {sample_title}')

        if missing or empty or dups:
            errors.append(f'{lf.name}: missing={len(missing)}, empty={len(empty)}, duplicates={len(dups)} sample={missing[:3] or empty[:3] or dups[:3]}')

        report.append((idx, code, data['name'], rev, len(missing), len(empty), len(dups)))

    for row in report:
        print(f'[{row[0]:02d}] {row[2]:10s} ({row[1]:7s}) review={row[3]:18s} missing={row[4]} empty={row[5]} dups={row[6]}')
    print(f'\nValidated {len(locale_files)}/24 locale files.')
    if errors:
        print('\nValidation errors:')
        for e in errors:
            print(' -', e)
        sys.exit(1)
    if len(locale_files) < 24:
        print('WARNING: Not all 24 locale files exist yet.')
        sys.exit(2)
    print('ALL 24 LOCALES 100% COMPLETE AND VALIDATED!')


if __name__ == '__main__':
    main()
