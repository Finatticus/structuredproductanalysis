"""產生單一城市的地圖檔與軌道檔（台北、新北以外的縣市）。
用法：python -X utf8 _food-src/tools/geo_city.py <城市id> <原始資料夾>
輸出 _food-src/data/geo-<id>.json、rail-<id>.json（資料 © OpenStreetMap 貢獻者，ODbL）"""
import json,math,sys,os,re,collections,glob
CID,RAW=sys.argv[1:3]; HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
L=lambda n:json.load(open(os.path.join(RAW,n+'.json'),encoding='utf8'))['elements']
LAT={'taoyuan':24.95,'hsinchu':24.75,'taichung':24.2,'tainan':23.1,'kaohsiung':22.8,'keelung':25.12,'yilan':24.65,'miaoli':24.5,'changhua':23.98,'nantou':23.85,'yunlin':23.68,'chiayi':23.45,'pingtung':22.4,'hualien':23.75,'taitung':22.85}[CID]
CITYNAME={'taoyuan':'桃園','hsinchu':'新竹','taichung':'台中','tainan':'台南','kaohsiung':'高雄','keelung':'基隆','yilan':'宜蘭','miaoli':'苗栗','changhua':'彰化','nantou':'南投','yunlin':'雲林','chiayi':'嘉義','pingtung':'屏東','hualien':'花蓮','taitung':'台東'}[CID]
KX=111320*math.cos(math.radians(LAT)); KY=110770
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

MAIN={'kaohsiung':(22.4,120.1,23.5,121.1),'keelung':(25,121.5,25.21,121.85),'yilan':(24.2,121.2,25.1,122.05)}.get(CID)  # 不畫外海離島
D=[]
for e in L('dist'):
    rg=[r for r in stitch([dp(G(x['geometry']),30) for x in e['members'] if x['type']=='way' and x.get('role') in('outer','') and x.get('geometry')]) if len(r)>3 and area(r)>1.5e5]
    if MAIN: rg=[r for r in rg if MAIN[0]<r[0][0]<MAIN[2] and MAIN[1]<r[0][1]<MAIN[3]]
    if not rg: print('無輪廓',e['tags']['name']); continue
    c=cen(max(rg,key=area))[1]; D.append({'name':e['tags']['name'].split(' ')[0].replace('臺','台'),'rings':[R(r) for r in rg],'c':c,'km':sum(map(area,rg))/1e6})
D.sort(key=lambda d:-d['km']); print(len(D),'區',round(sum(d['km'] for d in D)),'km2',[(d['name'],round(d['km'],1),d['rings'][0][0]==d['rings'][0][-1]) for d in D])
ntr=[r for d in D for r in d['rings']]
BX=[(min(p[0] for p in r)-.03,min(p[1] for p in r)-.03,max(p[0] for p in r)+.03,max(p[1] for p in r)+.03) for r in ntr]
def close(p,lim):
    for r,b in zip(ntr,BX):
        if b[0]<p[0]<b[2] and b[1]<p[1]<b[3] and (inside(p,r) or min(dist(p,q) for q in r)<lim): return True
    return False
inC=lambda pts:any(inside(p,r) for p in (pts[0],pts[len(pts)//2],pts[-1]) for r,b in zip(ntr,BX) if b[0]<p[0]<b[2] and b[1]<p[1]<b[3])
def polys(f,tol,lo,hi):
    o=[]
    for e in L(f):
        if e['type']=='way': o.append(dp(G(e['geometry']),tol))
        else: o+=stitch([dp(G(x['geometry']),tol) for x in e['members'] if x['type']=='way' and x.get('role')=='outer' and x.get('geometry')])
    return [r for r in o if len(r)>3 and lo<area(r)<hi and inC(r)]
out={'districts':[{k:v for k,v in d.items() if k!='km'} for d in D],'water':[R(r,4) for r in polys('river',25,90000,1e9)],'parks':[R(r,4) for r in polys('park',20,120000,6e6)]}
rd=collections.defaultdict(list)
for e in L('road'):
    h=e['tags']['highway']; g=G(e['geometry'])
    if len(g)>1 and inC(g): rd['a' if h in('motorway','trunk') else 'b'].append(g)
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
out['roads']={k:[R(dp(r,30),4) for r in join(v) if sum(dist(r[i-1],r[i]) for i in range(1,len(r)))>300] for k,v in rd.items()}
f=os.path.join(HERE,'data',f'geo-{CID}.json'); json.dump(out,open(f,'w',encoding='utf8',newline='\n'),ensure_ascii=False,separators=(',',':')); print(os.path.getsize(f)//1024,'KB',{k:len(v) for k,v in out.items()})
# 軌道：捷運與輕軌用路線關係，台鐵與高鐵用軌道
COL={'taoyuan':[('A','機場捷運','#8246AF',r'機場'),('O','中和新蘆線','#F5A31A',r'迴龍順向')],'hsinchu':[],'taichung':[('TG','台中捷運綠線','#6FB52C',r'綠|烏日文心北屯')],'tainan':[],'kaohsiung':[('KR','高雄捷運紅線','#E2262E',r'紅線'),('KO','高雄捷運橘線','#F39A1E',r'橘線'),('KC','高雄輕軌','#7DB72F',r'輕軌|環狀')]}.get(CID,[])
def clip(ws,lim):
    seg=[]
    for s in ws:
        cur=[]
        for p in s:
            if close(p,lim): cur.append(p)
            elif cur: seg.append(cur); cur=[]
        if cur: seg.append(cur)
    return seg
def tidy(seg,tol):
    u=[]
    for s in seg:
        s=R(dp(s,tol))
        if len(s)>1 and s not in u and s[::-1] not in u: u.append(s)
    return u
hs=lambda t:t.get('highspeed')=='yes' or '高速鐵路' in t.get('name','')+t.get('operator','')
rail=[e for e in L('rail') if not e['tags'].get('service')]
print('軌道名',collections.Counter(e['tags'].get('name') for e in rail).most_common(14)); rels=L('lines'); print('路線',[(e['id'],e['tags'].get('name'),e['tags'].get('ref'),e['tags'].get('colour')) for e in rels])
mrt=[{'id':'TR','name':'台鐵','color':'#5B6670','path':tidy(clip(join([G(e['geometry']) for e in rail if not hs(e['tags']) and not re.search('捷運|糖|阿里山',e['tags'].get('name','')+e['tags'].get('operator',''))]),300),20)},
     {'id':'HS','name':'高鐵','color':'#D9661F','path':tidy(clip(join([G(e['geometry']) for e in rail if hs(e['tags'])]),300),20)}]
for c,n,col,rx in COL:
    M=[e for e in rels if re.search(rx,e['tags'].get('name',''))]; M=M[:1] if c!='A' else M[:1]
    ws=[r for e in M for r in stitch([G(x['geometry']) for x in e['members'] if x['type']=='way' and x.get('geometry') and x.get('role','')==''])]
    mrt.append({'id':c,'name':n,'color':col,'path':tidy(clip(ws,2500),6)})
def near(p,path):
    x,y=m(p);b=1e9
    for i in range(1,len(path)):
        ax,ay=m(path[i-1]);bx,by=m(path[i]);dx,dy=bx-ax,by-ay;q=dx*dx+dy*dy
        t=max(0,min(1,((x-ax)*dx+(y-ay)*dy)/q)) if q else 0; b=min(b,math.hypot(x-ax-t*dx,y-ay-t*dy))
    return b
used={s['name'] for f in glob.glob(os.path.join(HERE,'data','rail-*.json')) if CID not in f for s in json.load(open(f,encoding='utf8'))['stations']}
NOSTN={'勝興','龍騰','陽光小','南方小','古莊號誌','花蓮港','枋野','東海'}  # 不載客或已停用
stn={}
for e in L('stn'):
    t=e['tags']; op=t.get('operator','')+t.get('network',''); n=t.get('name','').replace('臺','台'); p=(e['lat'],e['lon'])
    if t.get('disused')=='yes' or t.get('railway:traffic_mode')=='freight' or t.get('usage')=='tourism' or re.search('糖|阿里山|烏來|森林|Skytrain',op+n): continue
    n=n if n.endswith('總站') else re.sub(r'(火車站|車站|站)$','',n)
    n=re.sub(r' *\(.*\)$','',n)
    if not n or n in NOSTN or not close(p,1200): continue
    if re.search('高速鐵路|高鐵',op): ln={'HS'}
    elif re.search('[臺台]灣鐵|[臺台]鐵',op): ln={'TR'}
    else:
        ln={l['id'] for l in mrt[2:] if l['path'] and min(near(p,s) for s in l['path'])<120}
        if not ln and min([near(p,s) for s in mrt[0]['path']] or [1e9])<60: ln={'TR'}; print('以距離判斷為台鐵',n,op)
    if not ln: print('無線',n,op); continue
    if 'HS' in ln and not n.startswith('高鐵'): n='高鐵'+n
    s=stn.get(n)
    if s and min(dist(p,q) for q in s['pts'])>700: print('同名異站',n,op,round(min(dist(p,q) for q in s['pts']))); n+='（台鐵）' if 'TR' in ln else '（捷運）'; s=stn.get(n)
    s=s or stn.setdefault(n,{'name':n,'pts':[],'lines':set(),'exits':[]}); s['pts'].append(p); s['lines']|=ln
north={s['name']:s for f in glob.glob(os.path.join(HERE,'data','rail-*.json')) if CID not in f for s in json.load(open(f,encoding='utf8'))['stations']}
for s in stn.values():
    s['p']=[round(sum(p[i] for p in s['pts'])/len(s['pts']),5) for i in(0,1)]
    o=north.get(s['name'])
    if o and dist(o['p'],s['p'])>1500: print('與他城市車站同名',s['name']); s['name']+=f'（{CITYNAME}）'
for e in L('exits'):
    p=(e['lat'],e['lon'])
    if not stn: break
    s=min((x for x in stn.values() if x['lines']-{'TR','HS'}),key=lambda s:min(dist(p,q) for q in s['pts']),default=None)
    if s and min(dist(p,q) for q in s['pts'])<450: s['exits'].append([(e['tags'].get('ref') or '').strip(),round(p[0],5),round(p[1],5)])
st=[{'name':s['name'],'p':s['p'],'lines':sorted(s['lines']),'exits':sorted(s['exits'])} for s in stn.values()]
mrt=[l for l in mrt if l['path']]
f=os.path.join(HERE,'data',f'rail-{CID}.json'); json.dump({'mrt':mrt,'stations':st},open(f,'w',encoding='utf8',newline='\n'),ensure_ascii=False,separators=(',',':'))
print(os.path.getsize(f)//1024,'KB',len(st),'站')
for l in mrt: print(l['id'],l['name'],len(l['path']),sum(map(len,l['path'])),[s['name'] for s in st if l['id'] in s['lines']])
