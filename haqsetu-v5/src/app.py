"""Local HaqSetu server and reproducible evaluation. Run from any directory."""
import json, re, math, os, sys, hashlib, urllib.request, unicodedata, threading, time, sqlite3, statistics
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import retrieval

if (ROOT/'.env').exists():
    for line in (ROOT/'.env').read_text(encoding='utf-8-sig').splitlines():
        k, _, v = line.partition('=')
        if k.startswith('PARAM_'):
            os.environ.setdefault(k, v.strip().strip('"').strip("'"))
URL = 'https://api-3cf4b59f.bharatgen.com/v1/embeddings'
def clean_key(value):
    value=value.strip().strip('"').strip("'").strip()
    return re.sub(r'^(?:authorization:\s*)?bearer\s+', '',value,flags=re.I).strip()

KEY = clean_key(os.getenv('PARAM_API_KEY',''))
LIVE = bool(KEY and URL)
PORT = int(os.getenv('PORT', os.getenv('HAQSETU_PORT', '8000')))
TIMEOUT = max(5, min(120, int(os.getenv('PARAM_TIMEOUT', '60'))))
ROWS = [x.split('|') for x in (HERE/'issues.txt').read_text(encoding='utf8').splitlines()]
ACTIONS = [x.split('|') for x in (HERE/'actions.txt').read_text(encoding='utf8').splitlines()]
DOCS = [' '.join(x[2:]) for x in ROWS]
TRUSTED_FACETS = set(DOCS) | {
    f[k]
    for f in retrieval.build_multivector_texts(ROWS, ACTIONS)
    for k in ('en', 'indic', 'cues')
}
LOCK = threading.Lock()
QUERY_CACHE = retrieval.QueryVectorCache(128)

STOPWORDS = set(
    'my the a an to has is was been i for of it and in are am were be being have had '
    'how what why who when where which can could would should do does did may might must '
    'will shall you your our their this that these those there here from with about by on at or as if so then than '
    'में है का है। आहे'.split()
)

def tokens(s):
    clean = re.sub(r'[?.,!;:\'"()\[\]{}<>/\\|\-_\u0964\u0965]+', ' ', unicodedata.normalize('NFC', s.lower()))
    return {t for t in clean.split() if t and t not in STOPWORDS}

def guard(q):
    if not isinstance(q,str) or not 2 <= len(q.strip()) <= 400:
        raise ValueError('Enter 2–400 characters.')
    if re.search(r'(?i)\bsk-[a-z0-9_-]{6,}|\b[A-Z]{4}0[A-Z0-9]{6}\b',q) or sum(c.isdigit() for c in q)>2 or re.search(r'@|https?://|\b[A-Za-z]{5}\d{4}[A-Za-z]',q,re.I):
        raise ValueError('Remove numbers, email addresses and links. Use only the status wording.')

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None

class ServiceError(Exception):
    def __init__(self, message, status=0):
        self.status=status
        super().__init__(message)

def explain(code, raw):
    # Never output upstream bodies, which can include credentials or user input.
    msg=raw.decode('utf8','replace').lower()
    if code in (401,403) or any(x in msg for x in ('api key','api_key','authorization','unauthorized','invalid token')):
        return 'Access rejected. Check the event key and access window.'
    if code==429 or 'rate limit' in msg:
        return 'Rate limited. Wait a minute and retry.'
    if code==404: return 'Endpoint unavailable. Check the current event notebook URL.'
    if code>=500: return 'Service error. Retry later.'
    if 'model' in msg and any(x in msg for x in ('not found','does not exist','unknown model','invalid model')):
        return 'Model unavailable. Verify param2-embedding with the help desk.'
    if any(x in msg for x in ('too long','maximum context','max_tokens','input length','too many tokens')):
        return 'Input length rejected. Try shorter wording.'
    if 'quota' in msg or 'expired' in msg: return 'Check event quota and expiry.'
    if 'json' in msg: return 'Server reported a JSON format error.'
    if 'input' in msg: return 'Server rejected the input field.'
    return 'Request rejected. Test the original Namaste cell in Colab with the same key.'

def request_vector(text, array=False):
    data={'model':'param2-embedding','input':[text] if array else text}
    body=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode('utf8')
    req=urllib.request.Request(URL,body,{'Content-Type':'application/json','Accept':'application/json',
        'User-Agent':'HaqSetu/5.0','Authorization':'Bearer '+KEY})
    try:
        with urllib.request.build_opener(NoRedirect).open(req,timeout=TIMEOUT) as res:
            v=json.load(res)['data'][0]['embedding']
        if len(v)!=2048: raise ValueError()
        norm=math.sqrt(sum(x*x for x in v))
        if not norm or not math.isfinite(norm): raise ValueError()
        return [x/norm for x in v]
    except urllib.error.HTTPError as exc:
        with exc:
            reason=explain(exc.code,exc.read(4096))
        raise ServiceError(f'HTTP {exc.code}. {reason}',exc.code) from None
    except OSError:
        raise ServiceError('Network or TLS failure. Check connectivity to the event API.') from None
    except (TypeError,KeyError,IndexError,ValueError,OverflowError):
        raise ServiceError('Expected a valid 2048-dimensional embedding. Check event response format.') from None

def embed(s,stage='Search query',trusted=False):
    if not trusted and s not in TRUSTED_FACETS: guard(s)
    if not LIVE or not KEY.isascii() or not KEY.isprintable() or ' ' in KEY:
        raise ServiceError('Check the key. Paste only the original, unmasked token.')
    try:
        return request_vector(s)
    except ServiceError as first:
        if first.status!=400 or any(x in str(first) for x in ('Access rejected','expiry','Rate limited','Model unavailable')):
            raise ServiceError(f'{stage} - {first}',first.status) from None
        try:
            return request_vector(s,True)
        except ServiceError as second:
            if s in DOCS and second.status==400:
                # Use the short English title and explanation for oversized mixed-script rows.
                row=ROWS[DOCS.index(s)]
                try:
                    v=request_vector(row[2]+' '+row[3])
                    print(f'{stage} used compact English text.', flush=True)
                    return v
                except ServiceError as compact:
                    raise ServiceError(f'{stage} - {first} Array and compact retries failed. Last error: {compact}',compact.status) from None
            raise ServiceError(f'{stage} - {first} Array retry: {second}',second.status) from None

def embed_cached(s, stage='Search query', retries=2, bypass_cache=False):
    guard(s)
    cache_key = URL + '|' + unicodedata.normalize('NFC', s.strip())
    if not bypass_cache:
        cached = QUERY_CACHE.get(cache_key)
        if cached is not None:
            return cached, True
    last_err = None
    for attempt in range(retries + 1):
        try:
            vec = embed(s, stage)
            QUERY_CACHE.put(cache_key, vec)
            return vec, False
        except ServiceError as err:
            last_err = err
            if err.status in (0, 429, 502, 503, 504) and attempt < retries:
                time.sleep(0.35 * (2 ** attempt))
                continue
            raise
    raise last_err

REFS={'1':[1,36],'6':[5,6],'8':[8,38],'11':[11,31,32,34,37],'12':[12,41],'14':[14,24],'15':[15,18,35],'19':[19,52],'33':[33,53],'42':[42,48],'44':[44,47],'45':[29,45,50],'49':[49,56],'59':[28,40,59]}
REFS={r[0]:REFS.get(r[0],[int(r[0])]) for r in ROWS}
folder=ROOT/'evaluation'
def _data_dir():
    if os.getenv('VERCEL') or not os.access(ROOT, os.W_OK):
        d = Path('/tmp/haqsetu-data')
        d.mkdir(parents=True, exist_ok=True)
        return d
    return ROOT

def save(path,obj):
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(obj,ensure_ascii=False,indent=1),encoding='utf8')
    tmp.replace(path)
def index():
    with LOCK:
        ddir = _data_dir()
        missing = []
        paths = []
        for s, row in zip(DOCS, ROWS):
            p = ddir / ('.cache-' + hashlib.sha256((URL + s).encode()).hexdigest())
            paths.append(p)
            if not p.exists():
                missing.append((p, s, row[0]))
        if missing:
            if os.getenv('VERCEL') and len(missing) > 1:
                with ThreadPoolExecutor(max_workers=6) as pool:
                    vecs = list(pool.map(lambda item: embed(item[1], 'Guide row ' + item[2]), missing))
                for (p, _, _), vec in zip(missing, vecs):
                    save(p, vec)
            else:
                for p, s, rid in missing:
                    save(p, embed(s, 'Guide row ' + rid))
        return [json.loads(p.read_text()) for p in paths]

def mv_index():
    with LOCK:
        return retrieval.multivector_index(lambda txt, stg='Guide facet': embed(txt, stg, trusted=True), _data_dir(), URL, ROWS, ACTIONS, save)

def dot(a,b):
    return sum(x*y for x,y in zip(a,b,strict=True))

def rank(q,live,detail=False,v=None):
    guard(q)
    if live:
        v=v or embed(q)
        scores=[dot(d,v) for d in index()]
    else:
        words=tokens(q)
        scores=[len(words & tokens(d))/math.sqrt(len(tokens(d))*max(1,len(words))) for d in DOCS]
    pairs=[(ROWS[i][0],round(scores[i],5)) for i in sorted(range(len(scores)),key=lambda i:-scores[i])
           if live or scores[i]>0][:3]
    return pairs if detail else [k for k,_ in pairs]

def project(v):
    # PCA via a centred Gram matrix and orthogonal power iteration.
    vectors=index()
    n=len(vectors)
    def center(x):return [a-sum(x)/n for a in x]
    means=[sum(x)/n for x in zip(*vectors)]
    points=[[a-b for a,b in zip(vec,means)] for vec in vectors+[v]]
    gram=[[dot(p,t) for t in points[:n]] for p in points]
    axes=[]
    for k in (1,2):
        u=center([math.sin(k*(i+1)) for i in range(n)])
        for _ in range(55):
            w=[dot(t,u) for t in gram[:n]]
            for prev in axes:
                coef=dot(w,prev)
                w=[a-coef*b for a,b in zip(w,prev)]
            norm=math.sqrt(dot(w,w))
            if norm<1e-10:return []
            u=[a/norm for a in w]
        axes.append(u)
    return [[round(dot(t,u)/math.sqrt(max(1e-12,dot(u,[dot(z,u) for z in gram[:n]]))),6) for u in axes] for t in gram]

# Shared by the Python service and the offline browser. No query labels or IDs are looked up.
PATTERNS = {
 'type':r'fixed deposit|term deposit|loan account|loan wala|loan wale|(?:^|[^a-z])(fd|ppf|nre|nri)(?:$|[^a-z])|कर्ज|ऋण खात|मुदत ठेव|सावधि जमा|लोन खात|લોન ખાત|ঋণের|স্থায়ী আমানত|రుణ ఖాత|ఫిక్స్‌డ్ డిపాజిట్|account type|खाते का प्रकार|खाते प्रकार',
 'specific':r'naam|date|institution|institut|सफल|यशस्वी|नोंद|नाव|रिकॉर्ड|नंबर|दिनांक|क्लिअरिंग|kyc|aadha|adhar|uid|npc[i ]|ifsc|pfms|post office|name|mismatch|dorm|inactive|merg|absorb|blocked|freeze|froz|permanent|clos|unclaim|branch|credit|debit|limit|gender|minor|adult|eighteen|18|register|registration|bank code|routing|recipient|rejected|success|shown paid|verification|identity|surname|deposit|linked|linking|आधार|खाता बंद|खाते बंद|केवाईसी|फ्रीज|गोठव|निष्क्रिय|विलय|विलीन|जमा|बालिग|सज्ञान|शाखा|नोंदणी|नाकार|तारीख|लिंग|ఆధార్|ఫ్రీజ్|నిష్క్రియ|కేవైసీ|లింక్|శాఖ|విలీనం|తేదీ|నమోదు|మూసి|స్తంభిం|తిరస్క|విజయవంత',
 'scope':r'bank|scholar|mahadbt|account|transfer|payment|application|stipend|benefit|disburs|grant|paisa|paise|form|payout|funds|money|शिष्यवृत्ती|छात्रवृत्ति|स्कॉलर|बँक|बैंक|भुगतान|खात|पैसे|अर्ज|आवेदन|स्कालर|స్కాలర్|డబ్బు|దరఖాస్తు|బ్యాంకు|ఖాతా|చెల్లింపు|શિષ્યવૃત્તિ|বৃত্তি',
 'vague':r'help|status|stuck|delay|arriv|problem|issue|error|trouble|where|when|what next|failed|unpaid|not received|waiting|pending|hasn.t come|nahi|kab|मदद|मदत|नहीं|नाही|कहाँ|स्थिती|अटक|प्रश्न|आली|సహాయం|ఆగింది|రాలేదు|ఎక్కడ',
 'other':r'weather|forecast|rainfall|cricket|football|hockey|recipe|cook|bake|ticket|train |flight|hotel|travel|itinerary|movie|cinema|song|music|sport|chess|game|poem|poetry|joke|story|capital of|python|javascript|translate|buy |restaurant|temperature|मौसम|क्रिकेट|टिकट|पाऊस|गाना|स्वयंपाक|వాతావరణ|సినిమా|రైలు',
}
def precheck(q):
    flags={k:bool(re.search(pattern,q.lower())) for k,pattern in PATTERNS.items()}
    if flags['other'] and not (flags['scope'] or flags['type']):return 'outside'
    if flags['specific'] or flags['type']:return ''
    if flags['vague'] and len(q.split())<=6:return 'clarify'
    return ''

def decision(q,pairs,live,thresholds=None):
    dec,_=retrieval.decision_with_reason(q,pairs,live,PATTERNS,thresholds)
    return dec

def evaluate(live):
    name='param2-v4' if live else 'keyword-v4'
    lines=(folder/'queries.txt').read_text(encoding='utf8').splitlines()
    cache=ROOT/('.cache-eval-'+hashlib.sha256(str((DOCS,lines,URL,PATTERNS)).encode()).hexdigest())
    out=json.loads(cache.read_text(encoding='utf8')) if live and cache.exists() else []
    for i,line in enumerate(lines[len(out):],len(out)+1):
        print(f'{name} {i}/{len(lines)}',end='\r',flush=True)
        l,e,q=line.split('|')
        start=time.perf_counter()
        pairs=rank(q,live,True)
        out.append(dict(language=l,query=q,expected=e,returned=[x[0] for x in pairs],decision=decision(q,pairs,live),ms=round(1000*(time.perf_counter()-start),1)))
        if live:save(cache,out)
    valid=[x for x in out if x['expected'].isdigit()]
    metrics={'top'+str(k):sum(x['expected'] in x['returned'][:k] for x in valid) for k in (1,3)}
    metrics['shownTop3']=sum(x['decision']=='match' and x['expected'] in x['returned'] for x in valid)
    lookup={r[0]:r[1] for r in ROWS}
    metrics['destination']=sum(bool(x['returned']) and lookup[x['returned'][0]]==lookup[x['expected']] for x in valid)
    for category in ('clarify','outside'):
        metrics[category]=sum(x['decision']==category and x['expected']==category for x in out)
    metrics['medianMs']=round(statistics.median(x['ms'] for x in out),1)
    save(folder/(name+'.json'),dict(total=len(out),retrieval=len(valid),hits=metrics,results=out))
    if live:cache.unlink(missing_ok=True)
    print(name,metrics)
    results=folder/'V4.md'
    heading='# HaqSetu V4 evaluation\n\nSynthetic development data. Each method uses 240 labelled retrieval cases, 30 vague requests and 30 unrelated examples.\n\n'
    if not live:results.write_text(heading,encoding='utf8')
    with results.open('a',encoding='utf8') as f:
        f.write(f'## {name}\n\n')
        for key,den in [('top1',240),('top3',240),('shownTop3',240),('destination',240),('clarify',30),('outside',30)]:
            f.write(f'- {key} {metrics[key]}/{den} ({metrics[key]*100/den:.1f}%)\n')
        f.write(f"- Median retrieval time {metrics['medianMs']} ms\n\n")
        for lang in dict.fromkeys(x['language'] for x in valid):
            batch=[x for x in valid if x['language']==lang]
            first=sum(x['expected'] in x['returned'][:1] for x in batch)
            f.write(f"- {lang} first choice {first}/{len(batch)}\n")
        f.write('\n')

def counters(event=None):
    with sqlite3.connect(_data_dir()/'.usage.sqlite') as db:
        db.execute('create table if not exists counts (event text primary key,n integer)')
        if event:
            valid={'issue-'+r[0] for r in ROWS}|{'helpful','unhelpful','clarify','outside','match','pocket_pass','checklist_done','browse_category'}|{f'lang-{i}' for i in range(24)}
            if event not in valid:raise ValueError()
            db.execute('insert into counts values (?,1) on conflict(event) do update set n=n+1',(event,))
        return dict(db.execute('select event,n from counts'))

def _load_eval_bundle():
    v4=all((folder/(method+'-v4.json')).exists() for method in ('keyword','param2'))
    latest=v4 or (folder/'param2.json').exists()
    base=folder if latest else folder/'legacy'
    tests=[]
    summaries={}
    analytics={}
    for name in ['param2','keyword']:
        dataset=json.loads((base/(name+('-v4' if v4 else '')+'.json')).read_text(encoding='utf8'))
        tests.append(dataset['results'])
        if latest:
            summaries[name]=dataset['hits']
            analytics[name]=retrieval.compute_eval_analytics(dataset,ROWS)
    if not latest and (folder/'keyword.json').exists():
        kw_v3=json.loads((folder/'keyword.json').read_text(encoding='utf8'))
        summaries['keyword']=kw_v3['hits']
        analytics['keyword']=retrieval.compute_eval_analytics(kw_v3,ROWS)

    # Preserve V3 and V4 measured archives separately so Judge Dashboard never conflates them.
    versions={}
    if (folder/'param2.json').exists() and (folder/'keyword.json').exists():
        p_v3=json.loads((folder/'param2.json').read_text(encoding='utf8'))
        k_v3=json.loads((folder/'keyword.json').read_text(encoding='utf8'))
        versions['v3']={
            'param2':{'hits':p_v3['hits'],'analytics':retrieval.compute_eval_analytics(p_v3,ROWS),'crossLang':retrieval.cross_language_consistency(p_v3['results'],ROWS)},
            'keyword':{'hits':k_v3['hits'],'analytics':retrieval.compute_eval_analytics(k_v3,ROWS),'crossLang':retrieval.cross_language_consistency(k_v3['results'],ROWS)},
        }
    if (folder/'keyword-v4.json').exists():
        k_v4=json.loads((folder/'keyword-v4.json').read_text(encoding='utf8'))
        v4_entry={'keyword':{'hits':k_v4['hits'],'analytics':retrieval.compute_eval_analytics(k_v4,ROWS),'crossLang':retrieval.cross_language_consistency(k_v4['results'],ROWS)}}
        if (folder/'param2-v4.json').exists():
            p_v4=json.loads((folder/'param2-v4.json').read_text(encoding='utf8'))
            v4_entry['param2']={'hits':p_v4['hits'],'analytics':retrieval.compute_eval_analytics(p_v4,ROWS),'crossLang':retrieval.cross_language_consistency(p_v4['results'],ROWS)}
        versions['v4']=v4_entry

    cases=[]
    for a,b in zip(*tests,strict=True):
        if any(a[key]!=b[key] for key in ('language','query','expected')):
            raise ValueError('Evaluation files are not paired')
        if not a['expected'].isdigit():continue
        cases.append([a['language'],a['query'],a['expected'],a['returned'],b['returned'],a.get('decision','match'),b.get('decision','match')])
    return v4, latest, summaries, analytics, versions, cases

def _load_v62_bundle():
    v62_dir=folder/'v6_2'
    if not v62_dir.exists():
        return {}
    bundle={}
    summary_p=v62_dir/'summary.json'
    if summary_p.exists():
        bundle['summary']=json.loads(summary_p.read_text(encoding='utf8'))
    heatmap_p=v62_dir/'similarity_heatmap.json'
    if heatmap_p.exists():
        bundle['heatmap']=json.loads(heatmap_p.read_text(encoding='utf8'))
    cross_p=v62_dir/'crosslang_672.json'
    if cross_p.exists():
        cross=json.loads(cross_p.read_text(encoding='utf8'))
        results=cross.get('results') or []
        misses=[
            {
                'language':r.get('language'),
                'langIdx':r.get('langIdx'),
                'expected':r.get('expected'),
                'returned':r.get('returned'),
                'decision':r.get('decision'),
                'detectedLang':r.get('detectedLang'),
                'detectCorrect':r.get('detectCorrect'),
                'query':r.get('query'),
                'ms':r.get('ms'),
            }
            for r in results
            if (r.get('returned') or [''])[0]!=r.get('expected') or not r.get('detectCorrect',True)
        ]
        bundle['crosslang']={
            'dataset':cross.get('dataset'),
            'generatedAt':cross.get('generatedAt'),
            'total':cross.get('total'),
            'failedCount':cross.get('failedCount',0),
            'hits':cross.get('hits'),
            'perLanguage':cross.get('perLanguage'),
            'misses':misses,
        }
    single_p=v62_dir/'param2_single.json'
    multi_p=v62_dir/'param2_multivector.json'
    kw_p=v62_dir/'keyword.json'
    if single_p.exists() and multi_p.exists() and kw_p.exists():
        s_rows=json.loads(single_p.read_text(encoding='utf8')).get('results') or []
        m_rows=json.loads(multi_p.read_text(encoding='utf8')).get('results') or []
        k_rows=json.loads(kw_p.read_text(encoding='utf8')).get('results') or []
        failures=[]
        for sr,mr,kr in zip(s_rows,m_rows,k_rows):
            exp=sr.get('expected','')
            s_miss=(exp.isdigit() and ((sr.get('returned') or [''])[0]!=exp or sr.get('decision')!='match')) or (not exp.isdigit() and sr.get('decision')!=exp)
            m_miss=(exp.isdigit() and ((mr.get('returned') or [''])[0]!=exp or mr.get('decision')!='match')) or (not exp.isdigit() and mr.get('decision')!=exp)
            if s_miss or m_miss:
                failures.append({
                    'language':sr.get('language'),
                    'query':sr.get('query'),
                    'expected':exp,
                    'single':{'returned':sr.get('returned'),'decision':sr.get('decision'),'ms':sr.get('ms')},
                    'multi':{'returned':mr.get('returned'),'decision':mr.get('decision'),'ms':mr.get('ms')},
                    'keyword':{'returned':kr.get('returned'),'decision':kr.get('decision'),'ms':kr.get('ms')},
                })
        bundle['failures']=failures
    return bundle

def _read_scripts():
    parts=[]
    for fname in ('ui_i18n.js','ui_pocket.js','ui_dashboards.js','ui_v6.js','ui.js'):
        fpath=HERE/fname
        if fpath.exists():
            parts.append(fpath.read_text(encoding='utf8'))
    return '\n'.join(parts)

def page(offline=False):
    v4, latest, summaries, analytics, versions, cases = _load_eval_bundle()
    v5_data = json.loads((HERE/'data_v5.json').read_text(encoding='utf8')) if (HERE/'data_v5.json').exists() else {'groups':[],'issues':{}}
    ui_translations = json.loads((HERE/'translations_ui.json').read_text(encoding='utf8')) if (HERE/'translations_ui.json').exists() else {'languages':[],'locales':{}}
    v62_bundle = _load_v62_bundle()
    data=dict(
        v4=v4,
        patterns=PATTERNS,
        latest=latest,
        summaries=summaries,
        analytics=analytics,
        versions=versions,
        v62=v62_bundle,
        refs=REFS,
        rows=ROWS,
        actions=ACTIONS,
        v5=v5_data,
        uiTranslations=ui_translations,
        thresholds=retrieval.DEFAULT_THRESHOLDS,
        cases=cases,
        live=LIVE and not offline,
        offline=offline,
    )
    return (HERE/'index.html').read_text(encoding='utf8').replace('/*STYLE*/',(HERE/'style.css').read_text(encoding='utf8')).replace('/*SCRIPT*/',_read_scripts()).replace('/*DATA*/null',json.dumps(data).replace('<',r'\u003c')).encode()

def _static_asset(rel):
    for base in (ROOT/'docs', HERE/'pwa', ROOT.parent/'public'/'assets'/'aistudio'):
        p = base / rel
        if p.exists() and p.is_file():
            return p.read_bytes()
    return None

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send(self,status,data,typ='application/json',cache_ctl='no-store'):
        self.send_response(status)
        ct = typ + ('; charset=utf-8' if typ.startswith('text/') or typ in ('application/json','application/javascript','application/manifest+json') else '')
        self.send_header('Content-Type',ct)
        self.send_header('Cache-Control',cache_ctl)
        self.end_headers()
        self.wfile.write(data)
    def do_GET(self):
        path=self.path.split('?',1)[0]
        if path=='/stats':return self.send(200,json.dumps(counters()).encode())
        if path=='/health':return self.send(200,json.dumps({'ok':True,'live':LIVE,'issues':len(ROWS),'cache':QUERY_CACHE.stats()}).encode())
        static_map={
            '/manifest.webmanifest':('manifest.webmanifest','application/manifest+json'),
            '/sw.js':('sw.js','application/javascript'),
            '/icon.svg':('icon.svg','image/svg+xml'),
            '/pwa-192.png':('pwa-192.png','image/png'),
            '/pwa-512.png':('pwa-512.png','image/png'),
            '/apple-touch-icon.png':('apple-touch-icon.png','image/png'),
            '/assets/aistudio/image_e3e566bf.png':('image_e3e566bf.png','image/png'),
        }
        if path in static_map:
            fname,mime=static_map[path]
            blob=_static_asset(fname)
            if blob is not None:
                return self.send(200,blob,mime,'public, max-age=3600' if fname!='sw.js' else 'no-cache')
        if path!='/': return self.send(404,b'{}')
        self.send(200,page(),'text/html')
    def do_POST(self):
        ctype=(self.headers.get('Content-Type') or '').split(';',1)[0].strip().lower()
        if self.path not in ('/search','/pair','/event','/diagnostics') or ctype!='application/json':
            return self.send(400,b'{}')
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=4096: raise ValueError()
            obj=json.loads(self.rfile.read(n))
            if self.path=='/event':return self.send(200,json.dumps(counters(obj['event'])).encode())
            q=obj['q']
            if self.path=='/pair':guard(obj['other'])
            guard(q)
        except Exception:
            return self.send(400,b'{"error":"Use only short status wording. Remove identifiers and contact details."}')
        try:
            started=time.perf_counter()
            thresholds=retrieval.parse_thresholds(obj.get('thresholds'))
            mode=obj.get('mode','baseline')
            if mode not in ('baseline','multivector'):
                mode='baseline'
            if self.path=='/pair':
                if not LIVE:raise ServiceError('Start with a team key for live comparison.')
                v1,_=embed_cached(q,'Pair phrase 1')
                v2,_=embed_cached(obj['other'],'Pair phrase 2')
                results=dict(similarity=dot(v1,v2),cache=QUERY_CACHE.stats())
            else:
                kw=rank(q,False,True)
                lang_info=retrieval.detect_language_info(q)
                early=precheck(q)
                if self.path=='/search' and not obj.get('plot') and not obj.get('includeDiagnostics') and early:
                    diag=retrieval.build_diagnostics(q,[],kw,LIVE,PATTERNS,tokens,DOCS,ROWS,thresholds,mode)
                    return self.send(200,json.dumps(dict(param=[],keyword=kw,decision=early,detectedLang=lang_info['lang'],detectedLangInfo=lang_info,diagnostics=diag)).encode())
                v=None
                cache_hit=False
                pa=[]
                mv_details=None
                if LIVE:
                    v,cache_hit=embed_cached(q,bypass_cache=bool(obj.get('bypassCache',False)))
                    if mode=='multivector':
                        mv_entries=mv_index()
                        pa,mv_details=retrieval.score_multivector(v,mv_entries)
                    else:
                        pa=rank(q,True,True,v)
                dec=decision(q,pa if LIVE else kw,LIVE,thresholds)
                diag=retrieval.build_diagnostics(q,pa,kw,LIVE,PATTERNS,tokens,DOCS,ROWS,thresholds,mode,mv_details,cache_hit)
                results=dict(
                    keyword=kw,
                    param=pa,
                    decision=dec,
                    detectedLang=lang_info['lang'],
                    detectedLangInfo=lang_info,
                    mode=mode if LIVE else 'keyword',
                    diagnostics=diag,
                    cache=QUERY_CACHE.stats(),
                    ms=round(1000*(time.perf_counter()-started),1),
                    points=project(v) if LIVE and obj.get('plot') else []
                )
        except ServiceError as err:
            print(str(err),flush=True)
            return self.send(502,json.dumps({'error':str(err)}).encode())
        except Exception:
            return self.send(502,b'{"error":"Embedding request failed. Check key, request format and connectivity. Browse the guide below."}')
        self.send(200,json.dumps(results).encode())

if __name__=='__main__':
    if '--probe' in sys.argv:
        try:
            embed('Namaste from Param Embedding','Notebook test')
            print('Notebook test OK (2048 dimensions). Checking guide...',flush=True)
            index()
            print('Guide index ready. Live search enabled.',flush=True)
        except ServiceError as err:
            print('Param check failed:',err)
            sys.exit(1)
    elif '--evaluate' in sys.argv:
        try:
            evaluate(False)
            if LIVE:evaluate(True)
            else:print('No key. Param 2 evaluation skipped.')
        except ServiceError as err:
            print('Evaluation paused. Restart to resume.',err)
            sys.exit(1)
    else:
        print(f'http://127.0.0.1:{PORT}', 'Param 2 configured' if LIVE else 'Keyword mode',flush=True)
        ThreadingHTTPServer(('127.0.0.1',PORT),Handler).serve_forever()
