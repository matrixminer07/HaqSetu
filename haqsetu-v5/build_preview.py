from src.app import ROOT,page
(ROOT/'docs').mkdir(exist_ok=True)
(ROOT/'docs/index.html').write_bytes(page(True))
print('Static demo built in docs/index.html')
