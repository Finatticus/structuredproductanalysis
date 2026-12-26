"""產生新北的地圖檔，以及台北、新北共用的軌道檔（捷運、輕軌、台鐵）。
用法：python -X utf8 _food-src/tools/geo_north.py <新北原始資料夾>
輸出 _food-src/data/geo-newtaipei.json、rail-north.json（資料 © OpenStreetMap 貢獻者，ODbL）"""
import json,math,sys,os,re,collections
RAW=sys.argv[1]; HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
L=lambda n:json.load(open(os.path.join(RAW,n),encoding='utf8'))['elements']
KX=111320*math.cos(math.radians(25.06)); KY=110770
m=lambda p:(p[1]*KX,p[0]*KY); dist=lambda a,b:math.hypot(m(a)[0]-m(b)[0],m(a)[1]-m(b)[1])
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
def cen(r):
    P=[m(p) for p in r]; A=x=y=0
    for i in range(len(P)):
        c=P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1]; A+=c; x+=(P[i-1][0]+P[i][0])*c; y+=(P[i-1][1]+P[i][1])*c
    return abs(A/2),[round(y/3/A/KY,5),round(x/3/A/KX,5)] if A else r[0]
area=lambda r:cen(r)[0]
def inside(p,ring):
    y,x=p;c=False
    for i in range(len(ring)):
        (y1,x1),(y2,x2)=ring[i-1],ring[i]
        if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c
NAMES='板橋 三重 中和 永和 新莊 新店 土城 蘆洲 樹林 汐止 鶯歌 三峽 淡水 瑞芳 五股 泰山 林口 深坑 石碇 坪林 三芝 石門 八里 平溪 雙溪 貢寮 金山 萬里 烏來'.split()
D=[]
for e in L('dist.json'):
    rg=[r for r in stitch([dp(G(x['geometry']),35) for x in e['members'] if x['type']=='way' and x.get('role') in('outer','')]) if area(r)>1.5e5]
    a,c=cen(max(rg,key=area)); D.append({'name':e['tags']['name'],'rings':[R(r) for r in rg],'c':c,'km':sum(map(area,rg))/1e6})
D.sort(key=lambda d:NAMES.index(d['name'][:-1])); print('面積',round(sum(d['km'] for d in D)),[(d['name'],round(d['km'],1),sum(map(len,d['rings']))) for d in D])
tp=json.load(open(os.path.join(HERE,'data','geo-taipei.json'),encoding='utf8'))
allr=[r for d in D+tp['districts'] for r in d['rings']]; ntr=[r for d in D for r in d['rings']]
close=lambda p,lim,rs:any(inside(p,r) or min(dist(p,q) for q in r)<lim for r in rs)
inNT=lambda pts:any(inside(p,r) for p in (pts[0],pts[len(pts)//2],pts[-1]) for r in ntr)
def polys(f,tol,lo,hi):
    o=[]
    for e in L(f):
        if e['type']=='way': o.append(dp(G(e['geometry']),tol))
        else: o+=stitch([dp(G(x['geometry']),tol) for x in e['members'] if x['type']=='way' and x.get('role')=='outer' and x.get('geometry')])
    return [r for r in o if len(r)>3 and lo<area(r)<hi and inNT(r)]
out={'districts':[{k:v for k,v in d.items() if k!='km'} for d in D],'water':[R(r,4) for r in polys('river.json',25,60000,1e9)],'parks':[R(r,4) for r in polys('park.json',20,80000,6e6)]}
rd=collections.defaultdict(list)
for e in L('road.json'):
    h=e['tags']['highway']; g=G(e['geometry'])
    if len(g)>1 and inNT(g): rd['a' if h in('motorway','trunk') else 'b' if h=='primary' else 'c'].append(g)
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
out['roads']={k:[R(dp(r,25),4) for r in join(v) if sum(dist(r[i-1],r[i]) for i in range(1,len(r)))>250] for k,v in rd.items()}
f=os.path.join(HERE,'data','geo-newtaipei.json'); json.dump(out,open(f,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':')); print(os.path.getsize(f)//1024,'KB',{k:len(v) for k,v in out.items()},{k:sum(map(len,v)) for k,v in out['roads'].items()})
# 軌道
LINES=[('TR','台鐵','#5B6670',None),('BR','文湖線','#B5792A',[447449]),('R','淡水信義線','#E3002C',[5378981]),('R2','新北投支線','#F28BA8',[2665129]),('G','松山新店線','#008659',[4250357]),('G2','小碧潭支線','#B9CF2E',[4250381]),('O','中和新蘆線','#F5A31A',[4250354,4250355]),('BL','板南線','#0070BD',[199038]),('Y','環狀線','#F2D300',[3322093]),('LB','三鶯線','#5FB4DC',[5341250]),('V','淡海輕軌','#D8547F',[9154523,5990742]),('K','安坑輕軌','#A5894F',[15443525]),('A','機場捷運','#8246AF',[2108764])]
rel={e['id']:e for e in L('lines.json')}; mrt=[]
for c,n,col,ids in LINES:
    if ids: ws=[r for i in ids for r in stitch([G(x['geometry']) for x in rel[i]['members'] if x['type']=='way' and x.get('geometry') and x.get('role','')=='' ])]
    else: ws=[r for r in join([G(e['geometry']) for e in L('traw.json')+L('branch.json') if e['tags'].get('name') in('宜蘭線','縱貫線','縱貫線西正線','平溪線','深澳線','竹子嶺隧道','三貂嶺隧道','八堵橋') and e['tags'].get('service') is None])]
    seg=[];
    for s in ws:
        cur=[]
        for p in s:
            if (close(p,2500,allr) if ids else close(p,300,allr) or (p[0]>25.05 and 121.6<p[1]<121.86)): cur.append(p)
            elif cur: seg.append(cur); cur=[]
        if cur: seg.append(cur)
    u=[]
    for s in seg:
        s=R(dp(s,6 if ids else 20))
        if len(s)>1 and s not in u: u.append(s)
    mrt.append({'id':c,'name':n,'color':col,'path':u})
def near(p,path):
    x,y=m(p);b=1e9
    for i in range(1,len(path)):
        ax,ay=m(path[i-1]);bx,by=m(path[i]);dx,dy=bx-ax,by-ay;q=dx*dx+dy*dy
        t=max(0,min(1,((x-ax)*dx+(y-ay)*dy)/q)) if q else 0; b=min(b,math.hypot(x-ax-t*dx,y-ay-t*dy))
    return b
stn={}
for e in L('tra.json'):
    t=e['tags']; op=t.get('operator','')+t.get('network','')
    if '高' in op and '鐵' in op and '臺鐵' not in op or '烏來' in op: continue
    n=t.get('name','').replace('臺','台').removesuffix('站').removesuffix('車'); n={'台北':'台北車站'}.get(n,n); p=(e['lat'],e['lon'])
    tra='臺鐵' in op or '臺灣鐵路' in op or '臺灣鐵' in op
    if not n or not close(p,150 if tra else 2500,allr): continue
    ln={'TR'} if tra else {l['id'] for l in mrt if l['id']!='TR' and l['path'] and min(near(p,s) for s in l['path'])<90}
    if n=='北門': ln-={'A'}
    if n=='新埔': ln-={'Y'}
    if not ln: print('無線',n); continue
    s=stn.get(n)
    if s and min(dist(p,q) for q in s['pts'])>700: print('同名異站',n,round(min(dist(p,q) for q in s['pts']))); n+='（台鐵）' if tra else ''; s=stn.get(n)
    s=s or stn.setdefault(n,{'name':n,'pts':[],'lines':set(),'exits':[]}); s['pts'].append(p); s['lines']|=ln
for s in stn.values(): s['p']=[round(sum(p[i] for p in s['pts'])/len(s['pts']),5) for i in(0,1)]
old={s['name']:s for s in tp.get('stations',[])}
for e in L('exits.json'):
    p=(e['lat'],e['lon']); s=min(stn.values(),key=lambda s:min(dist(p,q) for q in s['pts']))
    if min(dist(p,q) for q in s['pts'])<450: s['exits'].append([(e['tags'].get('ref') or '').strip(),round(p[0],5),round(p[1],5)])
st=[{'name':s['name'],'p':s['p'],'lines':sorted(s['lines']),'exits':sorted(s['exits'])} for s in stn.values()]
f=os.path.join(HERE,'data','rail-north.json'); json.dump({'mrt':mrt,'stations':st},open(f,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print(os.path.getsize(f)//1024,'KB',len(st),'站'); print('舊有新無',[n for n in old if n not in stn]); print('線不同',[(n,old[n]['lines'],sorted(stn[n]['lines'])) for n in old if n in stn and set(old[n]['lines'])-set(stn[n]['lines'])])
for l in mrt: print(l['id'],l['name'],len(l['path']),sum(map(len,l['path'])),[s['name'] for s in st if l['id'] in s['lines']])
