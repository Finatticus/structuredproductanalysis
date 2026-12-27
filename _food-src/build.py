"""餐廳網站建置。在 repo 根目錄執行：python -X utf8 _food-src/build.py
讀 _food-src/data/<城市>/*.json（每檔一批餐廳）＋ geocode.json ＋ michelin.json，輸出 food/data/。
城市列在 cities.json，ready 為 true 的才輸出；地圖用 geo-<城市>.json，軌道依 rail 欄共用。
資料有錯會列出並停止；加 --draft 可先輸出；加 --all 會把全部縣市都輸出，只供本機預覽。"""
import json,os,re,sys,math,glob,shutil,collections
H=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(os.path.dirname(H),'food','data'); os.makedirs(OUT,exist_ok=True)
J=lambda p,d=None:json.load(open(os.path.join(H,'data',p),encoding='utf8')) if d is None or os.path.exists(os.path.join(H,'data',p)) else d
DRAFT='--draft' in sys.argv; 
TYPES='壽司 割烹懷石 天婦羅 串燒 鐵板燒 牛排 燒肉 火鍋 法國料理 義大利料理 歐陸料理 創新料理 台菜 粵菜 其他中菜 海鮮 蔬食 各國料理 甜點套餐'.split()
FORMS=['無菜單','套餐','板前','可單點']; HOW=['線上','電話','LINE','IG','FB','現場','Email','熟客']; WD='一二三四五六日'
CITIES=J('cities.json')
if '--all' in sys.argv:  # 只供本機預覽：全部縣市都輸出，資料不齊也照出
    DRAFT=True
    for c in CITIES: c['ready']=True; c.setdefault('checked','2026-12-27')
ROOF=J('geo-taipei.json')['districts']
KX=111320*math.cos(math.radians(25.06)); KY=110770
LATS={'taoyuan':24.95,'hsinchu':24.75,'taichung':24.2,'tainan':23.1,'kaohsiung':22.8,'keelung':25.12,'yilan':24.65,'miaoli':24.5,'changhua':23.98,'nantou':23.85,'yunlin':23.68,'chiayi':23.45,'pingtung':22.4,'hualien':23.75,'taitung':22.85}
dist=lambda a,b:math.hypot((a[1]-b[1])*KX,(a[0]-b[0])*KY)
def inside(p,ring):
    y,x=p;c=False
    for i in range(len(ring)):
        (y1,x1),(y2,x2)=ring[i-1],ring[i]
        if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c
def near(ll):
    o=[]
    for s in rail['stations']:
        ex=[(dist(ll,e[1:]),e[0]) for e in s['exits']] or [(dist(ll,s['p']),'')]
        d,e=min(ex); o.append([s['name'],re.sub('^出口','',e),round(d)])
    o.sort(key=lambda x:x[2]); return [x for x in o if x[2]<=2500][:3] or [x for x in o[:1] if x[2]<=6000]
err=[];warn=[]
def bad(r,m): err.append(f"{r.get('name')}: {m}")
gc=J('geocode.json',{}); mich={m['id']:m for m in J('michelin.json')}; fixes=J('fixes.json',{}); hist=J('michelin_history.json',{}); ifs=J('ifscore.json',{}); mman=J('michelin_manual.json',{}); dk=J('drinks.json',{}); CH=J('chefs.json',{'people':{},'shops':{},'groups':{},'places':{}}); gof={i:g for g,L in CH['groups'].items() for i in L}
def score(i,g):
    x=ifs.get(i)
    if g.get('g') and not(x and str(g.get('asof') or '')[:4]!='2026'): return dict(g=g['g'],n=g.get('n'),asof=g.get('asof') or '')  # 今年以前的 Google 分數，有愛食記就改用愛食記
    return dict(g=x['g'],n=x['n'],asof='2026-12',by='愛食記',u='https://ifoodie.tw/restaurant/'+x['id']) if x else dict(g=None,n=None,asof='')
items=[];ids=set();STN={}  # 八里的店不列淡水河對岸的車站
def rows():
    global geo,rail,DIST,CHECKED,KX
    for c in CITIES:
        if not c.get('ready'): continue
        KX=111320*math.cos(math.radians(LATS.get(c['id'],25.06))); geo=J(f"geo-{c['id']}.json"); rail=J(c['rail']+'.json'); STN.update({s['name']:s['p'] for s in rail['stations']}); DIST=[d['name'] for d in geo['districts']]; CHECKED=c['checked']
        for f in sorted(glob.glob(os.path.join(H,'data',c['id'],'*.json'))):
            for r in json.load(open(f,encoding='utf8'))['items']: yield c['id'],r
for city,r in rows():
    if 1:
        r.update(fixes.get(r['id'],{}))
        if r.get('status','open')!='open' or '--all' in sys.argv and 'type' not in r: continue
        if r['id'] in ids: bad(r,'id 重複 '+r['id'])
        ids.add(r['id']); m=mich.get(r.get('mid') or '')
        if r['type'] not in TYPES: bad(r,'類型 '+str(r['type']))
        if r['dist'] not in DIST: bad(r,'行政區 '+str(r['dist']))
        for x in r.get('form',[]):
            if x not in FORMS: bad(r,'形式 '+x)
        b=r.get('book') or {}
        for x in b.get('how',[]):
            if x not in HOW: bad(r,'訂位 '+x)
        for u in [r.get('web'),r.get('ig'),r.get('fb'),b.get('url'),(r.get('price') or {}).get('src')]+[s.get('u') for s in r.get('src',[])]+(r.get('rev') or {}).get('src',[]):
            if u and not re.match(r'https?://[^\s]+\.[^\s]+$',u): bad(r,'網址 '+u)
        p=r.get('price') or {}
        for k in('lunch','dinner'):
            v=p.get(k)
            if v is not None and not(isinstance(v,list) and len(v)==2 and all(isinstance(x,(int,float)) for x in v) and 200<=v[0]<=v[1]<=60000): bad(r,f'價格 {k} {v}')
        h=r.get('hours'); hh=None
        if h:
            if set(h)!=set(WD): bad(r,'營業日鍵 '+''.join(h))
            else:
                hh=[]
                for d in WD:
                    day=[]
                    for s in h[d]:
                        q=re.fullmatch(r'(\d{1,2}):(\d\d)-(\d{1,2}):(\d\d)',s)
                        if not q or int(q[1])>24 or int(q[3])>30: bad(r,'時段 '+s); continue
                        day.append([f'{int(q[1]):02}:{q[2]}',f'{int(q[3])%24:02}:{q[4]}'])
                    hh.append(day)
                if not any(hh): bad(r,'整週都休')
        ll=(gc.get(r['id']) or {}).get('ll') or ([round(m['lat'],6),round(m['lng'],6)] if m else None)
        if not ll: (warn if DRAFT else err).append(f"{r['name']}: 沒有座標 {r['addr']}")
        else:
            d=next((d['name'] for d in geo['districts'] if any(inside(ll,g) for g in d['rings'])),None)
            if d!=r['dist'] and not r.get('distok'):  # distok：門牌屬於這區、實際蓋在別區的飛地（例如霧台的古茶柏安街）
                e=min(dist(ll,p) for x in geo['districts'] if x['name']==r['dist'] for g in x['rings'] for p in g)
                (warn if e<150 else err).append(f"{r['name']}: 座標在 {d}，資料寫 {r['dist']}（離邊界 {e:.0f} m）")
        if not r['addr'].startswith(r['dist']): bad(r,'地址開頭 '+r['addr'])
        for k in('one','food','story'):
            if not r.get(k): warn.append(f"{r['name']}: 缺 {k}")
        rv=r.get('rev') or {}; g=(rv.get('score') or {})
        if g.get('g') and not 1<=g['g']<=5: bad(r,'評分')
        mm=mman.get(r['id'],{}); star=(mm.get('m') or {'1':1,'2':2,'3':3,'sel':'sel','bib':'bib'}.get(str(r.get('mich') or ''),0)) if not m else {'3 star':3,'2 star':2,'1 star':1,'bib':'bib','':'sel'}[m['aw']]
        items.append(dict(id=r['id'],c=city,n=r['name'],en=r.get('en') or '',d=r['dist'],a=r['addr'],ll=ll,ap=1 if (gc.get(r['id']) or {}).get('q') in('鄰近','約略') else 0,near=[] if (gc.get(r['id']) or {}).get('q')=='約略' else [x for x in near(ll) if not (r['dist']=='八里區' and STN[x[0]][1]>121.42 and STN[x[0]][0]>25.11)] if ll else [],t=r['type'],cu=r.get('cuisine') or r['type'],form=[x for x in FORMS if x in r.get('form',[])],one=r.get('one') or '',m=star,mh=hist.get(r['id']) or dict(sorted({**{y:v for y,v in (r.get('michhist') or {}).items() if v},**({'2026':str(star)} if star else {})}.items())),gs=1 if r.get('green') or m and m['green'] not in('','False') else 0,mu='https://guide.michelin.com'+m['href'] if m else mm.get('u',''),aw=r.get('awards') or [],
            pl=p.get('lunch'),pd=p.get('dinner'),pn=p.get('note') or '',svc=p.get('svc'),pas=p.get('asof') or '',ps=p.get('src') or '',h=hh,hn=r.get('hours_note') or '',
            book=dict(how=b.get('how',[]),url=b.get('url') or '',note=b.get('note') or ''),tel=r.get('tel') or '',web=r.get('web') or '',ig=r.get('ig') or '',fb=r.get('fb') or '',
            seats=str(r.get('seats') or ''),room=r.get('room') or '',roomn=r.get('roomn') or '',kids=r.get('kids') or '',dress=r.get('dress') or '',cork=r.get('cork') or '',park=r.get('park') or '',go=r.get('go') or '',chef=r.get('chef') or '',ch=CH['shops'].get(r['id']) or [],gp=gof.get(r['id']) or '',dk=dk.get(r['id']),story=r.get('story') or '',food=r.get('food') or '',dishes=r.get('dishes') or [],
            rev=dict(**score(r['id'],g),good=rv.get('good') or [],bad=rv.get('bad') or [],src=rv.get('src') or []),src=r.get('src') or [],unsure=r.get('unsure') or [],warn=r.get('warn') or '',wt=r.get('wt') or '',chk=r.get('chk') or CHECKED))
print(len(items),'間',collections.Counter(i['d'] for i in items).most_common()); print(collections.Counter(i['t'] for i in items).most_common()); print(collections.Counter(str(i['m']) for i in items))
for w in warn[:60]: print('提醒',w)
for e in err: print('錯誤',e)
if err and not DRAFT: sys.exit(1)
about=open(os.path.join(H,'data','about.html'),encoding='utf8').read() if os.path.exists(os.path.join(H,'data','about.html')) else ''
WORD=J('wording.json',{})
def word(o):
    if isinstance(o,str):
        if not o.startswith('http'):
            for a in sorted(WORD,key=len,reverse=True): o=o.replace(a,WORD[a])
        return o
    if isinstance(o,list): return [word(x) for x in o]
    if isinstance(o,dict): return {k:word(v) for k,v in o.items()}
    return o
items=word(items)
W=lambda n,o:open(os.path.join(OUT,n),'w',encoding='utf8',newline='\n').write(json.dumps(o,ensure_ascii=False,separators=(',',':')))
for c in CITIES:
    if not c.get('ready'): continue
    L=[{k:v for k,v in i.items() if k!='c'} for i in items if i['c']==c['id']]; c['n']=len(L); c['stars']=sum(1 for i in L if i['m'] in(1,2,3)); W(c['id']+'.json',dict(items=L))
    g={k:v for k,v in J(f"geo-{c['id']}.json").items() if k not in('mrt','stations')}
    if c['id']=='newtaipei': g['around']=[{'rings':d['rings']} for d in ROOF]
    W(f"geo-{c['id']}.json",g); W(c['rail']+'.json',J(c['rail']+'.json'))
    print(c['name'],len(L),'間',os.path.getsize(os.path.join(OUT,c['id']+'.json'))//1024,'KB')
# 不同縣市同名的行政區，網站內部會加城市名區分
nm=collections.Counter(d['name'] for c in CITIES if os.path.exists(os.path.join(H,'data',f"geo-{c['id']}.json")) for d in J(f"geo-{c['id']}.json")['districts'])
# 主廚與師承：places 記「待過的店」對到本站哪一間；同門只列本站有收錄的主廚
live={i['id']:i for i in items}; pl=CH['places']; PO={}; back=collections.defaultdict(list)
for n,x in CH['people'].items():
    now=[i for i in live if n in live[i]['ch']]
    if not now: continue
    past=[[a[0],a[1] if len(a)>1 else '']+([pl[a[0]]] if pl.get(a[0]) in live else []) for a in x.get('past',[])]
    PO[n]={k:v for k,v in dict(now=now,past=past,by=x.get('by') or '',u=x.get('u') or '').items() if v}
    for a in past:
        if n not in back[a[0]]: back[a[0]].append(n)
for i in items:
    for n in i['ch']:
        if n not in PO: print('錯誤 主廚沒有資料',i['n'],n)
for i in list(dk)+[x for L in CH['groups'].values() for x in L]+list(CH['shops']):
    if i not in live and '--all' not in sys.argv and not DRAFT: print('提醒 找不到店',i)
W('people.json',dict(people=PO,places={k:v for k,v in back.items() if len(v)>1},groups=CH['groups'],shops={i['id']:[i['n'],i['c'],i['cu']] for i in items if i['ch'] or i['gp'] or i['id'] in pl.values()}))
print('主廚',len(PO),'人；集團',len(CH['groups']),'；酒水',len(dk))
W('cities.json',dict(all=CITIES,about=about,dup=sorted(n for n,k in nm.items() if k>1)))
