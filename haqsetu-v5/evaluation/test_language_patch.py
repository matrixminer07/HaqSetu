from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'src'))
from retrieval import detect_language
for query in ['my scholarship account band hai','my account is band hai','THE account band hai and my scholarship is pending!', 'my scholarship nahi mili', 'my bank account freeze ho gaya hai']:
    assert detect_language(query)==23, query
for query in ['My account is frozen','My college band is playing','Please check the account for me','Scholarship stuck']:
    assert detect_language(query)==0, query
print('9 mixed-language controls passed')
