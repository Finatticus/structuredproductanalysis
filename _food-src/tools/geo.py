"""把 OpenStreetMap 原始資料簡化成網站用的地圖檔。用法：python -X utf8 _food-src/tools/geo.py <原始資料夾>
輸出 _food-src/data/geo-taipei.json（資料 © OpenStreetMap 貢獻者，ODbL）"""
import json,math,sys,os,collections
RAW=sys.argv[1]; HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
L=lambda n:json.load(open(os.path.join(RAW,n),encoding='utf8'))['elements']
KX=111320*math.cos(math.radians(25.06)); KY=110770
m=lambda p:(p[1]*KX,p[0]*KY)
def dp(pts,tol):
    if len(pts)<3: return pts
    P=[m(p) for p in pts]; keep={0,len(pts)-1}; st=[(0,len(pts)-1)]
    while st:
        a,b=st.pop(); ax,ay=P[a]; bx,by=P[b]; dx,dy=bx-ax,by-ay; n=math.hypot(dx,dy); best=0;k=None
        for i in range(a+1,b):
            d=abs(dy*(P[i][0]-ax)-dx*(P[i][1]-ay))/n if n else math.hypot(P[i][0]-ax,P[i][1]-ay)
            if d>best: best=d;k=i
        if best>tol: keep.add(k); st+=[(a,k),(k,b)]
    return [pts[i] for i in sorted(keep)]
R=lambda pts,n=5:[[round(p[0],n),round(p[1],n)] for p in pts]
G=lambda g:[(p['lat'],p['lon']) for p in g if p]
def stitch(ways):
    ways=[list(w) for w in ways if len(w)>1]; rings=[]
    while ways:
        r=ways.pop(0); ch=True
        while r[0]!=r[-1] and ch:
            ch=False
            for i,w in enumerate(ways):
                if w[0]==r[-1]: r+=w[1:]
                elif w[-1]==r[-1]: r+=w[::-1][1:]
                elif w[-1]==r[0]: r=w[:-1]+r
                elif w[0]==r[0]: r=w[::-1][:-1]+r
                else: continue
                ways.pop(i); ch=True; break
        rings.append(r)
    return rings
def area(r):
    P=[m(p) for p in r]; return abs(sum(P[i][0]*P[i-1][1]-P[i-1][0]*P[i][1] for i in range(len(P))))/2
TPE='中正 大同 中山 松山 大安 萬華 信義 士林 北投 內湖 南港 文山'.split()
out={'districts':[],'around':[]}
for e in L('dist.json'):
    nm=e['tags']['name']
    ways=[dp(G(x['geometry']),18) for x in e['members'] if x['type']=='way' and x.get('role') in('outer','')]
    rg=[r for r in stitch(ways) if area(r)>2e5]
    assert all(r[0]==r[-1] for r in rg) or nm[:-1] not in TPE,(nm,len(rg))
    big=max(rg,key=area); P=[m(p) for p in big]; A=cx=cy=0
    for i in range(len(P)):
        c=P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1]; A+=c; cx+=(P[i-1][0]+P[i][0])*c; cy+=(P[i-1][1]+P[i][1])*c
    d={'name':nm,'rings':[R(r) for r in rg],'c':[round(cy/3/A/KY,5),round(cx/3/A/KX,5)]}
    (out['districts'] if nm[:-1] in TPE else out['around']).append(d)
out['districts'].sort(key=lambda d:TPE.index(d['name'][:-1]))
# 河川
riv=[]
for e in L('river.json'):
    if e['type']=='way': riv.append(dp(G(e['geometry']),14))
    else: riv+=stitch([dp(G(x['geometry']),14) for x in e['members'] if x['type']=='way' and x.get('role')=='outer'])
out['water']=[R(r) for r in riv if area(r)>25000]
# 公園（較大者）
pk=[]
for e in L('park.json'):
    if e['type']=='way': pk.append(dp(G(e['geometry']),12))
    else: pk+=stitch([dp(G(x['geometry']),12) for x in e['members'] if x['type']=='way' and x.get('role')=='outer'])
out['parks']=[R(r,4) for r in pk if 40000<area(r)<3e6]
# 幹道
rd=collections.defaultdict(list)
for e in L('road.json'):
    h=e['tags']['highway']; k='a' if h in('motorway','trunk') else 'b' if h=='primary' else 'c' if h=='secondary' else None
    if k: rd[k].append(G(e['geometry']))
def join(ws):
    st=collections.defaultdict(list)
    for i,w in enumerate(ws): st[w[0]].append(i)
    used=set(); o=[]
    for i,w in enumerate(ws):
        if i in used: continue
        used.add(i); r=list(w)
        while True:
            n=[j for j in st.get(r[-1],[]) if j not in used]
            if not n: break
            used.add(n[0]); r+=ws[n[0]][1:]
        o.append(r)
    return o
out['roads']={k:[R(dp(r,9)) for r in join(v)] for k,v in rd.items()}
# 捷運
LINES=[('BR','文湖線','#B5792A',[447449]),('R','淡水信義線','#E3002C',[5378981]),('R2','新北投支線','#F28BA8',[2665129]),('G','松山新店線','#008659',[4250357]),('G2','小碧潭支線','#B9CF2E',[4250381]),('O','中和新蘆線','#F5A31A',[4250354,4250355]),('BL','板南線','#0070BD',[199038]),('Y','環狀線','#F2D300',[3322093]),('A','機場捷運','#8246AF',[2108764])]
rel={e['id']:e for e in L('mrt.json')}
out['mrt']=[]
for c,n,col,ids in LINES:
    segs=[]
    for i in ids:
        ws=[G(x['geometry']) for x in rel[i]['members'] if x['type']=='way' and x.get('geometry') and 'platform' not in x.get('role','')]
        segs+=[r for r in stitch(ws)]
    seen=[];u=[]
    for s in segs:
        s=dp(s,5)
        if s not in seen: seen.append(s);u.append(R(s))
    out['mrt'].append({'id':c,'name':n,'color':col,'path':u})
def near(p,path):
    x,y=m(p);b=1e9
    for i in range(1,len(path)):
        ax,ay=m(path[i-1]);bx,by=m(path[i]);dx,dy=bx-ax,by-ay;q=dx*dx+dy*dy
        t=max(0,min(1,((x-ax)*dx+(y-ay)*dy)/q)) if q else 0
        b=min(b,math.hypot(x-ax-t*dx,y-ay-t*dy))
    return b
S=L('sta.json'); stn={}
for e in S:
    t=e['tags']
    if t.get('railway')!='station' or t.get('station')=='monorail': continue
    n=t.get('name','').replace('臺','台').removesuffix('站').replace('台北車','台北車站')
    if not n: continue
    p=(e['lat'],e['lon']); ln={l['id'] for l in out['mrt'] if min(near(p,s) for s in l['path'])<90}
    if n=='北門': ln-={'A'}
    if n=='新埔': ln-={'Y'}
    if not ln: continue
    s=stn.setdefault(n,{'name':n,'pts':[],'lines':set(),'exits':[]}); s['pts'].append(p); s['lines']|=ln
for s in stn.values(): s['p']=[round(sum(p[i] for p in s['pts'])/len(s['pts']),5) for i in(0,1)]
dist=lambda a,b:math.hypot(m(a)[0]-m(b)[0],m(a)[1]-m(b)[1])
for e in S:
    if e['tags'].get('railway')!='subway_entrance': continue
    p=(e['lat'],e['lon']); s=min(stn.values(),key=lambda s:min(dist(p,q) for q in s['pts']))
    if min(dist(p,q) for q in s['pts'])<450: s['exits'].append([(e['tags'].get('ref') or '').strip(),round(p[0],5),round(p[1],5)])
out['stations']=[{'name':s['name'],'p':s['p'],'lines':sorted(s['lines']),'exits':sorted(s['exits'])} for s in stn.values()]
f=os.path.join(HERE,'data','geo-taipei.json'); json.dump(out,open(f,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print(os.path.getsize(f)//1024,'KB',{k:len(v) for k,v in out.items()},{k:sum(map(len,v)) for k,v in out['roads'].items()})
print([(d['name'],len(d['rings']),sum(map(len,d['rings']))) for d in out['districts']])
for l in out['mrt']: print(l['id'],len(l['path']),[s['name'] for s in out['stations'] if l['id'] in s['lines']])
