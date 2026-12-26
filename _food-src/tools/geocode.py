"""地址轉座標：用 OpenStreetMap 的台北、新北門牌資料（Overpass）。已查過的存在 data/geocode.json，不重查。
用法：python -X utf8 _food-src/tools/geocode.py"""
import json,re,os,glob,urllib.request,urllib.parse,time
H=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); F=os.path.join(H,'data','geocode.json')
gc=json.load(open(F,encoding='utf8')) if os.path.exists(F) else {}
CN='零一二三四五六七八九十'
def parse(a):
    a=re.sub(r'[（(].*?[)）]','',a).replace('臺','台').replace(' ','').replace('之','-')
    a=re.sub(r'^..區','',a); a=re.sub(r'(\d+)段',lambda m:CN[int(m[1])]+'段',a)
    m=re.match(r'(.+?(?:路|街|大道)(?:[一二三四五六七八九十]段)?)((?:\d+巷)?)((?:\d+弄)?)([\d\-]+)號',a)
    if not m: return None
    return m[1]+m[2]+m[3],m[4]
BB={'taipei':'24.95,121.45,25.22,121.67','newtaipei':'24.66,121.27,25.31,122.02'}; city={}
def ins(p,ring):
    y,x=p;c=False
    for i in range(len(ring)):
        (y1,x1),(y2,x2)=ring[i-1],ring[i]
        if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c
RG={d['name']:d['rings'] for c in BB for d in json.load(open(os.path.join(H,'data',f'geo-{c}.json'),encoding='utf8'))['districts']}
indist=lambda p,d:any(ins(p,r) for r in RG[d])
want={}
for f in glob.glob(os.path.join(H,'data','*taipei','*.json')):
    for r in json.load(open(f,encoding='utf8'))['items']:
        if r.get('status','open')!='open': continue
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
            if not indist(ll,d): continue
            c.append((0 if n==no else 1,0,*ll))
        if c: c.sort(); b=c[0]; gc[k]={'addr':a,'ll':[round(b[2],6),round(b[3],6)],'q':'門牌' if b[0]==0 else '同號'}
        else: print('查無',k,a,st,no)
    time.sleep(1)
json.dump(gc,open(F,'w',encoding='utf8'),ensure_ascii=False,indent=0); print('共',len(gc),'筆座標')
