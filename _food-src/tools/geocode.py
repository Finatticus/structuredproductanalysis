"""地址轉座標：用 OpenStreetMap 的門牌資料（Overpass）。已查過的存在 data/geocode.json，不重查。
用法：python -X utf8 _food-src/tools/geocode.py [城市 id…]"""
import sys,json,re,os,glob,urllib.request,urllib.parse,time
H=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); F=os.path.join(H,'data','geocode.json')
gc=json.load(open(F,encoding='utf8')) if os.path.exists(F) else {}
CN='零一二三四五六七八九十'
BB={'taipei':'24.95,121.45,25.22,121.67','newtaipei':'24.66,121.27,25.31,122.02','taoyuan':'24.58,120.97,25.13,121.48','hsinchu':'24.42,120.87,24.95,121.42','taichung':'23.99,120.44,24.45,121.46','tainan':'22.88,120.02,23.42,120.66','kaohsiung':'22.45,120.15,23.48,121.05','keelung':'25.04,121.60,25.21,121.83','yilan':'24.28,121.30,25.03,122.02','miaoli':'24.27,120.60,24.77,121.28','changhua':'23.76,120.23,24.22,120.70','nantou':'23.42,120.60,24.30,121.37','yunlin':'23.47,120.10,23.86,120.76','chiayi':'23.20,120.10,23.67,120.98','pingtung':'21.88,120.33,22.90,120.92','hualien':'23.08,120.96,24.40,121.80','taitung':'21.98,120.72,23.47,121.65'}
BB={c:b for c,b in BB.items() if os.path.exists(os.path.join(H,'data',f'geo-{c}.json'))}; city={}
RG={(c,d['name']):d['rings'] for c in BB for d in json.load(open(os.path.join(H,'data',f'geo-{c}.json'),encoding='utf8'))['districts']}
DN='|'.join(sorted({n for _,n in RG},key=len,reverse=True))
def parse(a):
    a=re.sub(r'[（(].*?[)）]','',a).replace('臺','台').replace(' ','').replace('之','-')
    a=re.sub(r'^(?:'+DN+')','',a); a=re.sub(r'^..?[里村](?![路街一二三四])(?:\d+鄰)?','',a); a=re.sub(r'(\d+)段',lambda m:CN[int(m[1])]+'段',a)
    m=re.match(r'(.+?(?:路|街|大道)(?:[^\d號]{1,3}段)?)((?:\d+巷)?)((?:\d+弄)?)([\d\-]+)號',a)
    if not m: return None
    return m[1]+m[2]+m[3],m[4]
def ins(p,ring):
    y,x=p;c=False
    for i in range(len(ring)):
        (y1,x1),(y2,x2)=ring[i-1],ring[i]
        if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c
indist=lambda p,c,d:any(ins(p,r) for r in RG[(c,d)])
want={}; new={}; only=sys.argv[1:]
for f in glob.glob(os.path.join(H,'data','*','*.json')):
    for r in json.load(open(f,encoding='utf8'))['items']:
        if r.get('status','open')!='open': continue
        if only and os.path.basename(os.path.dirname(f)) not in only: continue
        g=gc.get(r['id'])
        if g and g['addr']==r['addr']: continue
        p=parse(r['addr'])
        city[r['id']]=os.path.basename(os.path.dirname(f))
        if p: want[r['id']]=(r['addr'],r['dist'],*p)
        else: print('無法解析',r['name'],r['addr'])
def ask(q):
    for h in('https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'):
        try:
            rq=urllib.request.Request(h,urllib.parse.urlencode({'data':q}).encode(),{'User-Agent':'taipei-map-builder/1.0','Accept':'*/*'})
            return json.load(urllib.request.urlopen(rq,timeout=70))['elements']
        except Exception as e: print('重試',h,e)
    return []
ids=list(want)
for i in range(0,len(ids),25):
    part=ids[i:i+25]; q=''
    for k in part:
        a,d,st,no=want[k]; base=no.split('-')[0]
        q+=f'nwr["addr:street"="{st}"]["addr:housenumber"~"^{base}(號|-|之|$)"]({BB[city[k]]});'
    els=ask('[out:json][timeout:60];('+q+');out center tags;')
    for k in part:
        a,d,st,no=want[k]; c=[]
        for e in els:
            t=e['tags']
            if t.get('addr:street')!=st: continue
            n=t['addr:housenumber'].replace('號','').replace('之','-')
            if n.split('-')[0]!=no.split('-')[0]: continue
            ll=(e.get('lat') or e['center']['lat'],e.get('lon') or e['center']['lon'])
            if not indist(ll,city[k],d): continue
            c.append((0 if n==no else 1,0,*ll))
        if c: c.sort(); b=c[0]; new[k]={'addr':a,'ll':[round(b[2],6),round(b[3],6)],'q':'門牌' if b[0]==0 else '同號'}
        else: print('查無',k,a,st,no)
    time.sleep(1)
gc=json.load(open(F,encoding='utf8')) if os.path.exists(F) else {}; gc.update(new)  # 寫回前重讀，免得蓋掉別的工具剛寫的
json.dump(gc,open(F,'w',encoding='utf8'),ensure_ascii=False,indent=0); print('共',len(gc),'筆座標')
