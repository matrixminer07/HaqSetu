"""Build clean unseen 672-query cross-language benchmark (28 issues x 24 languages).

Guarantees zero overlap with issues.txt, actions.txt, and queries.txt, and verifies
every query passes app.guard() without exposing PII.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'src'
sys.path.insert(0, str(SRC))

import app

OUT_PATH = ROOT / 'evaluation' / 'queries_672.txt'

# Fresh natural student complaints for EN (0), HI (1), MR (2), TE (3) — distinct from issues.txt & queries.txt
FRESH_BASE = {
    0: {
        '1': 'I shut down that savings account at the bank permanently',
        '3': 'Bank branch is asking me to submit identity documents for KYC',
        '4': 'Just turned eighteen so the bank wants fresh verification for my minor account',
        '6': 'My bank savings account became inactive due to no usage',
        '11': 'My Aadhaar is not seeded in the NPCI mapper for DBT',
        '12': 'Bank put a freeze hold on incoming deposits into my account',
        '43': 'Our college institution has not finished MahaDBT registration yet',
        '51': 'My scholarship form got turned down due to incomplete entries',
        '54': 'My previous bank merged into a larger bank and stopped working',
        '55': 'Portal says payment succeeded yet my bank balance shows nothing',
        '59': 'Portal rejected the Aadhaar number typed inside my profile',
        '60': 'My gender entry inside the portal form is showing an error',
        '2': 'Bank marked my savings account as unclaimed DEAF balance',
        '7': 'One scholarship installment crossed the per-transaction deposit limit',
        '8': 'Account reached its total balance cap so full KYC is needed',
        '14': 'Scholarship money cannot enter a fixed deposit or loan account',
        '15': 'Bank system failed to locate the account details provided',
        '19': 'Beneficiary name on the portal differs from bank passbook records',
        '22': 'Clearing services at the recipient bank are temporarily halted',
        '26': 'Verification rejected the date entered on the application form',
        '30': 'Bank removed my earlier NPCI Aadhaar seeding connection',
        '33': 'Portal indicates my Aadhaar status is currently inactive',
        '42': 'College name does not match the PFMS bank or post office directory',
        '44': 'PFMS flagged the submitted bank account number as rejected',
        '45': 'Bank branch IFSC code is either missing or deactivated',
        '46': 'Selected bank or post office branch name appears incorrect',
        '49': 'Beneficiary category on portal mismatches the scholarship scheme',
        '57': 'Submitted IFSC code points to a completely different bank',
    },
    1: {
        '1': 'मैंने अपना बचत बैंक खाता हमेशा के लिए बंद करवा दिया है',
        '3': 'बैंक शाखा ने केवाईसी पूरा करने के लिए पहचान कागजात मांगे हैं',
        '4': 'अठारह साल पूरा होने पर नाबालिग खाते के लिए नए कागज मांगे जा रहे हैं',
        '6': 'लंबे समय तक लेनदेन न होने से मेरा खाता निष्क्रिय पड़ा है',
        '11': 'एनपीसीआई मैपर में मेरा आधार नंबर सीड नहीं दिख रहा है',
        '12': 'बैंक ने मेरे खाते में पैसे आने पर रोक लगा रखी है',
        '43': 'मेरे महाविद्यालय ने अभी तक छात्रवृत्ति पोर्टल पर पंजीकरण नहीं कराया',
        '51': 'अधूरे विवरण की वजह से मेरा छात्रवृत्ति आवेदन खारिज हो गया',
        '54': 'मेरा पुराना बैंक दूसरे बैंक में विलय होने के बाद बंद हो गया',
        '55': 'पोर्टल पर भुगतान सफल बताता है पर बैंक खाते में पैसा नहीं आया',
        '59': 'मेरी प्रोफाइल में दर्ज आधार संख्या गलत बताई जा रही है',
        '60': 'आवेदन प्रोफाइल में लिंग की जानकारी अमान्य दिखाई दे रही है',
        '2': 'बैंक ने मेरे बचत खाते को बिना दावे वाले डीईएएफ वर्ग में डाल दिया',
        '7': 'एकल लेनदेन की सीमा पार होने के कारण छात्रवृत्ति राशि रुक गई',
        '8': 'खाते की कुल जमा सीमा पूरी होने पर पूर्ण केवाईसी कराना जरूरी है',
        '14': 'ऋण या सावधि जमा खाते में छात्रवृत्ति की राशि स्वीकार नहीं होती',
        '15': 'बैंक द्वारा दिया गया खाता विवरण सिस्टम में नहीं मिल सका',
        '19': 'लाभार्थी का नाम बैंक पासबुक के नाम से मेल नहीं खा रहा',
        '22': 'प्राप्तकर्ता बैंक की क्लियरिंग सेवा अभी स्थगित कर दी गई है',
        '26': 'आधिकारिक फॉर्म में भरी गई तारीख सत्यापन में गलत निकली',
        '30': 'बैंक ने पहले से जुड़ा मेरा आधार एनपीसीआई लिंक हटा दिया है',
        '33': 'पोर्टल पर मेरा आधार नंबर अभी निष्क्रिय स्थिति दिखा रहा है',
        '42': 'संस्थान का नाम बैंक या डाकघर की मुख्य सूची से मेल नहीं खाता',
        '44': 'पीएफएमएस जांच में मेरा बैंक खाता क्रमांक अस्वीकार हो गया',
        '45': 'संस्थान की शाखा का आईएफएससी कोड या तो खाली है या बंद है',
        '46': 'पोर्टल पर बैंक या डाकघर की शाखा का नाम गलत चुना गया है',
        '49': 'लाभार्थी श्रेणी चुनी गई छात्रवृत्ति योजना से मेल नहीं खाती',
        '57': 'संस्थान का आईएफएससी कोड किसी दूसरे बैंक के नाम से जुड़ा है',
    },
    2: {
        '1': 'माझे बचत बँक खाते कायमस्वरूपी बंद करण्यात आले आहे',
        '3': 'बँक शाखेत केवायसी पूर्ण करण्यासाठी ओळख कागदपत्रे सादर करायची आहेत',
        '4': 'अठरा वर्षे पूर्ण झाल्यामुळे अल्पवयीन खात्याची पूर्ण पडताळणी मागितली आहे',
        '6': 'बरेच महिने व्यवहार नसल्यामुळे माझे बँक खाते निष्क्रिय झाले आहे',
        '11': 'एनपीसीआय मॅपरमध्ये माझ्या खात्याला आधार क्रमांक जोडलेला दिसत नाही',
        '12': 'बँकेने माझ्या खात्यात येणारी रक्कम तात्पुरती गोठवली आहे',
        '43': 'आमच्या महाविद्यालयाची पोर्टलवरील नोंदणी अद्याप पूर्ण झालेली नाही',
        '51': 'आवश्यक माहिती अपूर्ण असल्यामुळे माझा शिष्यवृत्ती अर्ज नाकारला गेला',
        '54': 'विलीनीकरणामुळे माझी जुनी बँक आता नव्या बँकेत विलीन झाली आहे',
        '55': 'पोर्टलवर पेमेंट यशस्वी दिसते पण खात्यात अजून पैसे जमा झालेले नाहीत',
        '59': 'माझ्या प्रोफाइलमधील आधार क्रमांक अमान्य असल्याचे पोर्टल दाखवते',
        '60': 'पोर्टल प्रोफाइलमध्ये निवडलेले लिंग चुकीचे असल्याचे दिसत आहे',
        '2': 'माझे बचत खाते बँकेत दावा न केलेल्या डीईएएफ यादीत गेले आहे',
        '7': 'एका व्यवहाराची मर्यादा ओलांडल्यामुळे शिष्यवृत्तीची रक्कम अडकली आहे',
        '8': 'खात्याची एकूण जमा मर्यादा पूर्ण झाल्याने पूर्ण केवायसी आवश्यक आहे',
        '14': 'कर्ज किंवा मुदत ठेव खात्यात शिष्यवृत्तीची रक्कम जमा होऊ शकत नाही',
        '15': 'बँकेच्या प्रणालीमध्ये माझा खाते क्रमांक शोधता आला नाही',
        '19': 'लाभार्थ्याचे नाव आणि बँक रेकॉर्डमधील नाव एकमेकांशी जुळत नाही',
        '22': 'संबंधित बँकेची क्लिअरिंग सेवा तात्पुरती बंद करण्यात आली आहे',
        '26': 'अधिकृत अर्जातील तारीख पडताळणीदरम्यान अमान्य ठरली आहे',
        '30': 'बँकेने माझ्या खात्याची पूर्वीची आधार जोडणी काढून टाकली आहे',
        '33': 'पोर्टलवर माझ्या आधारची स्थिती सध्या निष्क्रिय दिसत आहे',
        '42': 'महाविद्यालयाचे नाव पीएफएमएस बँक किंवा टपाल यादीशी जुळत नाही',
        '44': 'बँक किंवा पीएफएमएस प्रणालीने दिलेला खाते क्रमांक फेटाळला आहे',
        '45': 'महाविद्यालयाच्या खात्याचा आयएफएससी कोड गहाळ किंवा बंद आहे',
        '46': 'संस्थेच्या प्रोफाइलमधील बँक किंवा टपाल शाखेचे नाव चुकीचे आहे',
        '49': 'निवडलेली योजना आणि लाभार्थी प्रवर्ग यांच्यात तफावत आहे',
        '57': 'दिलेला आयएफएससी कोड दुसऱ्या बँकेचा असल्याचे दिसून आले आहे',
    },
    3: {
        '1': 'నా పొదుపు బ్యాంకు ఖాతాను శాశ్వతంగా మూసివేశాము',
        '3': 'బ్యాంకు శాఖలో కేవైసీ పూర్తి చేయడానికి గుర్తింపు పత్రాలు అడుగుతున్నారు',
        '4': 'పద్దెనిమిదేళ్లు నిండినందున మైనర్ ఖాతాకు పూర్తి కేవైసీ చేయాల్సి ఉంది',
        '6': 'చాలా రోజులుగా లావాదేవీలు లేకపోవడంతో ఖాతా నిష్క్రియంగా మారింది',
        '11': 'ఎన్‌పీసీఐ మ్యాపర్‌లో నా ఆధార్ సీడింగ్ ఇంకా నమోదు కాలేదు',
        '12': 'బ్యాంకు నా ఖాతాలోకి డబ్బు జమ కాకుండా ఫ్రీజ్ పెట్టింది',
        '43': 'మా కళాశాల ఇంకా పోర్టల్‌లో రిజిస్ట్రేషన్ పూర్తి చేయలేదు',
        '51': 'అవసరమైన వివరాలు లేకపోవడం వల్ల నా దరఖాస్తు తిరస్కరించబడింది',
        '54': 'పాత బ్యాంకు మరో పెద్ద బ్యాంకులో విలీనం కావడంతో సేవలు ఆగాయి',
        '55': 'చెల్లింపు విజయవంతమని చూపిస్తోంది కానీ ఖాతాలో నగదు జమ కాలేదు',
        '59': 'నా ప్రొఫైల్‌లో నమోదు చేసిన ఆధార్ సంఖ్య చెల్లదని చూపుతోంది',
        '60': 'అధికారిక ప్రొఫైల్‌లో ఎంచుకున్న లింగం వివరాలు తప్పుగా ఉన్నాయి',
        '2': 'నా పొదుపు ఖాతా క్లెయిమ్ చేయని ఖాతాల జాబితాలో చేర్చబడింది',
        '7': 'ఒకే లావాదేవీ పరిమితి దాటడం వల్ల ఉపకారవేతనం నిలిచిపోయింది',
        '8': 'ఖాతా మొత్తం డిపాజిట్ పరిమితి నిండినందున పూర్తి కేవైసీ అవసరం',
        '14': 'రుణ లేదా ఫిక్స్‌డ్ డిపాజిట్ ఖాతాలకు ఈ స్కాలర్‌షిప్ జమ కాదు',
        '15': 'బ్యాంకు వ్యవస్థలో నా ఖాతా వివరాలు గుర్తించబడలేదు',
        '19': 'లబ్ధిదారు పేరు బ్యాంకు రికార్డులలోని పేరుతో సరిపోలడం లేదు',
        '22': 'సంబంధిత బ్యాంకు క్లియరింగ్ సేవలు తాత్కాలికంగా నిలిపివేశారు',
        '26': 'దరఖాస్తు ఫారంలో నమోదు చేసిన తేదీ ధృవీకరణలో విఫలమైంది',
        '30': 'బ్యాంకు నా మునుపటి ఆధార్ ఎన్‌పీసీఐ లింకును తొలగించింది',
        '33': 'పోర్టల్‌లో ఆధార్ స్థితి ప్రస్తుతం నిష్క్రియంగా చూపుతోంది',
        '42': 'కళాశాల పేరు బ్యాంకు లేదా పోస్టాఫీసు జాబితాతో సరిపోలడం లేదు',
        '44': 'పీఎఫ్‌ఎంఎస్ తనిఖీలో ఈ బ్యాంకు ఖాతా సంఖ్య తిరస్కరించబడింది',
        '45': 'కళాశాల శాఖ యొక్క ఐఎఫ్‌ఎస్‌సీ కోడ్ లేకపోవడం లేదా నిలిపివేయబడింది',
        '46': 'సంస్థ ప్రొఫైల్‌లో ఇచ్చిన బ్యాంకు శాఖ పేరు తప్పుగా ఉంది',
        '49': 'ఎంచుకున్న పథకానికి లబ్ధిదారు వర్గానికి మధ్య తేడా ఉంది',
        '57': 'ఇచ్చిన ఐఎఫ్‌ఎస్‌సీ కోడ్ వేరే బ్యాంకుకు చెందినదిగా ఉంది',
    },
}


def main():
    locs = sorted((SRC / 'locales').glob('*.json'))
    docs_lower = [d.lower() for d in app.DOCS]
    actions_lower = [' '.join(a).lower() for a in app.ACTIONS]
    existing_300 = {
        line.split('|', 2)[2].strip().lower()
        for line in (ROOT / 'evaluation' / 'queries.txt').read_text(encoding='utf8').splitlines()
        if line.strip()
    }

    lines = []
    for lf in locs:
        d = json.loads(lf.read_text(encoding='utf8'))
        idx = d['idx']
        name = d['name']
        for row in app.ROWS:
            iid = row[0]
            if idx in FRESH_BASE:
                q = FRESH_BASE[idx][iid]
            else:
                q = d['v5']['issues'][iid]['explanation'].strip()
            app.guard(q)
            ql = q.lower()
            assert ql not in existing_300, f'Duplicate with queries.txt: {idx} {iid} {q}'
            assert not any(ql in doc for doc in docs_lower), f'Substring of issues.txt: {idx} {iid} {q}'
            assert not any(ql in act for act in actions_lower), f'Substring of actions.txt: {idx} {iid} {q}'
            lines.append(f'{idx}|{name}|{iid}|{q}')

    assert len(lines) == 672
    OUT_PATH.write_text('\n'.join(lines) + '\n', encoding='utf8')
    print(f'Wrote {len(lines)} clean unseen queries to {OUT_PATH}')


if __name__ == '__main__':
    main()
