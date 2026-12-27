"""drink_check.py：打開酒水出處頁，看價格旁邊是不是真的在講酒水（約 1 分鐘）。
只列出對不上的；多半是菜單做成圖片、訂位頁擋機器人，要用瀏覽器自己看圖確認。"""
import json,re,html,subprocess,os,glob
from concurrent.futures import ThreadPoolExecutor as T
H=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); D=json.load(open(H+'/data/drinks.json',encoding='utf8')); N={}
for f in glob.glob(H+'/../food/data/*.json'):
    d=json.load(open(f,encoding='utf8'))
    if isinstance(d,dict): N.update({r['id']:r['n'] for r in d.get('items',[]) if isinstance(r,dict)})
SK=re.compile('instagram|facebook|threads|guide.michelin',re.I); W=re.compile(r'酒|杯|pairing|glass|搭配|茶|wine|sake',re.I)
def page(u):
    if not u or SK.search(u): return None
    b=subprocess.run(['curl','-sL','--compressed','--max-time','20','-A','Mozilla/5.0','-w','\n%{http_code}',u],capture_output=True).stdout
    b,_,c=b.rpartition(b'\n')
    if c!=b'200': return None
    if b[:4]==b'%PDF':
        try:
            import pymupdf; return re.sub(r'(?<=\d) (?=[\d,])|(?<=,) (?=\d)','',re.sub(r'\s+',' ',' '.join(g.get_text() for g in pymupdf.open(stream=b,filetype='pdf'))))
        except Exception: return None
    t=re.sub(r'(?is)<(script|style)(?![^>]*json)[^>]*>.*?</\1>',' ',b.decode('utf8','replace'))
    return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',t)))
def go(i):
    P=[(l['n'],v) for l in D[i].get('l',[]) for v in sorted(set(l.get('p') or []))]
    if not P: return []
    t=page(D[i].get('u'))
    if t is None: return ['打不開']
    return [f'{n} {v}' for n,v in P if not any(W.search(t[max(0,m.start()-60):m.end()+40]) for m in re.finditer(f"(?<![\\d.])(?:{v}|{v:,})(?!\\d)",t))]
if __name__=='__main__':
    ids=list(D); R=list(T(16).map(go,ids)); n=0
    for i,o in zip(ids,R):
        if o: n+=1; print(N.get(i,i),'｜','、'.join(o),'｜',D[i].get('u','')[:110])
    print(f'共 {len(ids)} 間，{n} 間要用眼睛確認')
