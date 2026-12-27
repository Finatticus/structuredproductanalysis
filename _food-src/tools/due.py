"""更新檢查清單。在 repo 根目錄執行：
python -X utf8 _food-src/tools/due.py            只看本機資料，列出該查的店（幾秒）
python -X utf8 _food-src/tools/due.py --links    檢查官網與訂位連結（約一分鐘）
python -X utf8 _food-src/tools/due.py --mich     比對米其林最新名單（公開資料庫，不碰米其林官網）
python -X utf8 _food-src/tools/due.py --score 城市  更新愛食記分數並列出很久沒人去的店（每次間隔 2 秒）
可加 --date 2027-02-01 模擬某一天。"""
import json,re,sys,os,glob,datetime,subprocess,time,csv,io
from concurrent.futures import ThreadPoolExecutor
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); J=lambda p:json.load(open(os.path.join(R,p),encoding='utf8'))
arg=lambda k:sys.argv[sys.argv.index(k)+1] if k in sys.argv and sys.argv.index(k)+1<len(sys.argv) else None
now=datetime.date.fromisoformat(arg('--date') or str(datetime.date.today()))
C=J('food/data/cities.json')['all']; A=[dict(r,c=c['name'],cid=c['id']) for c in C for r in J(f"food/data/{c['id']}.json")['items']]
def curl(u,*a): 
    r=subprocess.run(['curl','-sL','--compressed','--max-time','20','-A','Mozilla/5.0 (compatible; restaurant-notes/1.0)','-w','\n@@%{http_code}',*a,u],capture_output=True).stdout.decode('utf8','replace'); b,_,s=r.rpartition('\n@@'); return s,b
def show(t,L,n=400):
    print(f'\n== {t}：{len(L)}'); [print('  ',x) for x in L[:n]]
months=lambda s:(now.year-int(s[:4]))*12+now.month-(int(s[5:7]) if len(s)>=7 else 12) if re.match(r'\d{4}',s or '') else 999
if '--links' in sys.argv:
    U={}
    for r in A:
        for k,u in(('官網',r['web']),('訂位',r['book']['url'])):
            if u and not re.search(r'inline\.app|facebook|instagram|opentable|line\.me|lin\.ee|threads',u): U.setdefault(u,(r['c'],r['n'],k))
    o=list(ThreadPoolExecutor(24).map(lambda u:(curl(u,'-o',os.devnull)[0],u),U)); show('打不開的連結（403／429 是擋機器人，用瀏覽器再看一次）',[f'{s} {"｜".join(U[u])} {u}' for s,u in o if s[:1] not in '23'])
elif '--mich' in sys.argv:
    t=curl('https://raw.githubusercontent.com/ngshiheng/michelin-my-maps/main/data/michelin_my_maps.csv')[1]; T=[]
    for x in csv.DictReader(io.StringIO(t)):
        try: la,lo=float(x['Latitude']),float(x['Longitude'])
        except ValueError: continue
        if 21.8<la<25.4 and 119.9<lo<122.1: a=x['Award']; T.append((x['Name'],a[0] if a[:1] in '123' else 'bib' if 'Bib' in a else 'sel',x['Address'],la,lo,x['Url'].rstrip('/').split('/')[-1]))
    key=J('_food-src/data/michelin_slugs.json'); H=J('_food-src/data/michelin_history.json'); by={s:i for i,L in key.items() for s in L}; N={r['id']:r for r in A}; y=str(now.year); got={}
    for n,a,ad,la,lo,s in T:
        if s in by: got[by[s]]=a
    print('名單共',len(T),'間'); show('等級和本站不同',[f"{N[i]['c']}｜{N[i]['n']} 本站 {N[i]['m'] or '無'} 名單 {a}" for i,a in got.items() if i in N and str(N[i]['m'])!=a])
    show('本站標有米其林、最新名單沒看到',[f"{r['c']}｜{r['n']}" for r in A if r['m'] and r['id'] not in got])
    show('名單有、本站沒對到（星級與入選；必比登多半是小吃，不列）',[f'{a} {n}｜{ad}' for n,a,ad,la,lo,s in T if s not in by and a!='bib'])
elif '--score' in sys.argv:
    p=os.path.join(R,'_food-src/data/ifscore.json'); S=json.load(open(p,encoding='utf8')); old=[]
    for r in A:
        if r['cid']!=arg('--score') or r['id'] not in S: continue
        s,h=curl('https://ifoodie.tw/restaurant/'+S[r['id']]['id']); m=re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',h,re.S)
        if s in('403','429'): print('被拒絕，停止',s); break
        try: x=json.loads(m[1])['props']['initialState']['restaurants']['restaurantInfo']; assert x['id']==S[r['id']]['id']
        except Exception: print('讀不到',r['n'],s); continue
        if x.get('rating'): S[r['id']].update(g=x['rating'],n=x['reviewCnt'])
        v=datetime.date.fromtimestamp(x.get('lastVisit') or 0)
        if (now-v).days>365: old.append(f"{r['n']} 最近一篇 {v}")
        time.sleep(2)
    open(p,'w',encoding='utf8',newline='\n').write(json.dumps(S,ensure_ascii=False,indent=0)); show('愛食記一年內沒有新文章，要查有沒有歇業',old)
else:
    E=J('_food-src/data/events.json'); show('到期的事件',[f"{e['date']} {e['what']}" for e in E if e['date']<=str(now)]); show('接下來 60 天的事件',[f"{e['date']} {e['what']}" for e in E if str(now)<e['date']<=str(now+datetime.timedelta(60))])
    show('有提醒或特殊狀態的店，每次都要查',[f"{r['c']}｜{r['n']}｜{r['wt'] or r['warn'][:40]}" for r in A if r['wt'] or r['warn']])
    ex=[]
    for r in A:
        for k,t in(('價格',r['pn']),('時間',r['hn']),('提醒',r['warn']),('待確認','。'.join(r['unsure']))):
            for m in re.finditer(r'(?<![看查找得截寫])[到至底前止～–-][^，。；]{0,6}?(20\d\d)\s?年\s?(\d+)\s?月(?:\s?(\d+)\s?日|底)?|(20\d\d)\s?年底',t):
                y=int(m[1] or m[4]); mo=int(m[2] or 12); d=min(int(m[3] or 28),28)
                if 1<=mo<=12 and datetime.date(y,mo,d)<now and y>=2026: ex.append(f"{r['c']}｜{r['n']}｜{k}：{t[max(0,m.start()-22):m.end()+4]}")
    show('文字裡的期限已經過了',ex)
    hi=lambda r:r['m'] in(1,2,3) or (r['pd'] or r['pl'] or [0])[0]>=3000
    show('星級或 3,000 元以上，價格超過 6 個月',[f"{r['c']}｜{r['n']}｜{r['pas'] or '沒有日期'}" for r in A if hi(r) and months(r['pas'])>6])
    show('其他店，價格超過 12 個月',[f"{r['c']}｜{r['n']}｜{r['pas'] or '沒有日期'}" for r in A if not hi(r) and months(r['pas'])>12])
    show('超過 180 天沒查核',[f"{r['c']}｜{r['n']}｜{r['chk']}" for r in A if (now-datetime.date.fromisoformat(r['chk'])).days>180])
