import sys, tempfile, json, io
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'src'))
import app
assert len(app.ROWS)==28
for bad in ['1234 5678 9012','xy@example.org','१२३४५६','']:
    try: app.guard(bad)
    except ValueError: continue
    raise AssertionError()
class Fixture:
    calls=0
    def open(self,req,timeout):
        self.calls+=1
        b=json.loads(req.data)
        assert b['model']=='param2-embedding' and isinstance(b['input'],str)
        v=[0]*2048
        v[app.DOCS.index(b['input']) if b['input'] in app.DOCS else 2]=1
        return io.BytesIO(json.dumps({'data':[{'embedding':v}]}).encode())
f=Fixture()
with tempfile.TemporaryDirectory() as t,patch.object(app,'ROOT',Path(t)),patch.object(app,'LIVE',True),patch.object(app,'KEY','fixture'),patch('urllib.request.build_opener',return_value=f):
    for i in range(2):assert app.rank('test',True)[0]=='4'
    assert f.calls==30
print('Guard, request format, fixture ranking and index cache passed')
import urllib.error
assert app.clean_key(' Authorization: Bearer sample ')=='sample'
class Reject:
    def __init__(self,n,code):
        self.n=n
        self.code=code
        self.calls=[]
    def open(self,req,timeout):
        self.calls.append(json.loads(req.data)['input'])
        if len(self.calls)<=self.n:
            raise urllib.error.HTTPError(app.URL,self.code,'error',{},io.BytesIO(b'{"error":"input invalid private-marker"}'))
        return io.BytesIO(json.dumps({'data':[{'embedding':[1]*2048}]}).encode())
for n,code in [(1,400),(2,400),(3,400),(1,401),(1,429)]:
    server=Reject(n,code)
    with patch.object(app,'LIVE',True),patch.object(app,'KEY','fixture'),patch('urllib.request.build_opener',return_value=server):
        try:
            assert len(app.embed(app.DOCS[0],'Guide row 1'))==2048
            assert code==400 and n<3
            assert server.calls[1]==[app.DOCS[0]]
        except app.ServiceError as e:
            assert 'private-marker' not in str(e) and 'Guide row 1' in str(e)
            assert len(server.calls)==n and (n==3 or code!=400)
print('400 recovery, persistent rejection, 401, 429 and redaction passed')
