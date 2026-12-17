import os, sys, subprocess, getpass, webbrowser, threading
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
from src import app
key=app.KEY
while True:
    if not key:
        key=app.clean_key(getpass.getpass('Param key (hidden, Enter for keyword only): '))
    os.environ['PARAM_API_KEY']=key
    if not key or subprocess.run([sys.executable,'src/app.py','--probe']).returncode==0:
        break
    choice=input('R to re-enter key, T to retry, Enter for keyword only: ').lower().strip()
    if choice=='t': continue
    if choice=='r':
        key=''
        continue
    os.environ['PARAM_API_KEY']=''
    break
if input('Run evaluation before opening? [y/N] ').lower()=='y':
    subprocess.run([sys.executable,'src/app.py','--evaluate'],check=False)
threading.Timer(1.2,webbrowser.open,args=('http://127.0.0.1:8000',)).start()
subprocess.run([sys.executable,'src/app.py'])
