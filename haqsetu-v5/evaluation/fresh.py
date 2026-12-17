"""Separate synthetic challenge set. No tuning or training takes place here."""
import sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'src'))
import app
folder=Path(__file__).parent
for live in ([False,True] if app.LIVE else [False]):
    data=[]
    for line in (folder/'fresh.txt').read_text(encoding='utf8').splitlines():
        expected,q=line.split('|')
        ranked=app.rank(q,live,True)
        decision=app.decision(q,ranked,live)
        ids=[id for id,_ in ranked]
        correct=(decision=='match' and expected in ids) if expected.isdigit() else decision==expected
        data.append(dict(expected=expected,query=q,returned=ids,decision=decision,correct=correct))
    method='param2' if live else 'keyword'
    app.save(folder/('fresh-'+method+'.json'),data)
    for group in ('outside','clarify','retrieval'):
        subset=[x for x in data if ('retrieval' if x['expected'].isdigit() else x['expected'])==group]
        print(method,group,sum(x['correct'] for x in subset),'of',len(subset))
