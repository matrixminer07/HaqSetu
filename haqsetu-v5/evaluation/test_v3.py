from unittest.mock import patch
import sys,tempfile,io,contextlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'src'))
import app
assert sum(len(x) for x in app.REFS.values())==48
assert len(set(i for x in app.REFS.values() for i in x))==48
assert all(len(r)==8 for r in app.ROWS)
assert app.decision('weather',[],True)=='outside'
assert app.decision('scholarship stuck',[],False)=='clarify'
for q in ('sk-'+'EXAMPLEKEY','ABCD0ABCDEF','user@domain'):
    try:app.guard(q)
    except ValueError:continue
    raise AssertionError()
def fake(s,*a):
    pos=app.DOCS.index(s) if s in app.DOCS else 0
    return [float(i==pos)*(pos+1) for i in range(2048)]
with tempfile.TemporaryDirectory() as t,patch.object(app,'ROOT',Path(t)),patch.object(app,'LIVE',True),patch.object(app,'embed',fake),patch.object(app,'folder',Path(t)):
    Path(t,'queries.txt').write_bytes((app.HERE.parent/'evaluation/queries.txt').read_bytes())
    assert len(app.project(fake('x')))==29
    assert app.counters('issue-12')=={'issue-12':1}
    with contextlib.redirect_stdout(io.StringIO()):
        app.evaluate(False)
        app.evaluate(True)
    assert b'"latest": true' in app.page()
print('V4 fixture: storage, PCA, full evaluation, page and guard checks passed')
assert app.precheck('I need scholarship help')=='clarify'
assert app.precheck('Tell me the weather')=='outside'
assert app.precheck('Account frozen')==''
assert app.rank('fixed deposit',False)[0]=='14'
assert app.decision('My KYC is pending',[('3',0.58),('4',0.57)],True)=='clarify'
assert app.decision('My KYC is pending',[('3',0.82),('4',0.57)],True)=='match'
