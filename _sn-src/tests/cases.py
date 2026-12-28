"""獨立重算（不照抄 calc.js 的寫法），產生 expected.json 給 test.html 比對。odds 用 numpy-free 的另一種亂數重做，誤差容許較大。"""
import json, random, math
from fractions import Fraction as Fr
random.seed(2027)
C=[]
def add(fn,args,exp,path,tol=None): C.append(dict(fn=fn,args=args,exp=exp,path=path,**({'tol':tol} if tol else {})))
R=random.uniform; I=random.randint
def redeem(fin,strike,ki,touched,mode):
    """用「拿到幾股」的方式算：1 元本金以 strike 買進 1/strike 股"""
    if fin>=strike: return 1.0
    if ki and not (fin<ki or (mode=='A' and touched)): return 1.0
    return (1/strike)*fin
for _ in range(60):
    o=dict(amt=I(1,50)*10000,rate=R(.02,.3),months=I(1,24),strike=R(.6,1),ki=random.choice([0,R(.4,.6)]),mode=random.choice('AE'),touched=random.random()<.5,fin=R(.2,1.4))
    cp=sum(o['amt']*o['rate']/12 for _ in range(o['months'])); b=o['amt']*redeem(o['fin'],o['strike'],o['ki'],o['touched'],o['mode'])
    add('fcn',[o],cp+b-o['amt'],'pnl'); add('fcn',[o],b,'back')
    # 不賠價位：代回去損益應為 0
    e=o['strike']*(1-o['rate']*o['months']/12); add('fcn',[dict(o,fin=e,ki=0)],0 if e<o['strike'] else None,'pnl') if e>0 else None
for _ in range(80):
    n=I(3,12); k=I(1,3); px=[[R(.55,1.2) for _ in range(k)] for _ in range(n)]
    o=dict(amt=100000,rate=R(.05,.25),ko=R(.9,1.05),step=random.choice([0,0,.05]),first=I(1,3),strike=R(.7,.95),ki=random.choice([0,.6]),memory=random.random()<.5,px=px)
    lv=lambda m:o['ko']-o['step']*(m-o['first'])
    hit=lambda i,m:px[m-1][i]>=lv(m)
    ex=0
    for m in range(o['first'],n+1):
        ok=all(any(hit(i,j) for j in range(o['first'],m+1)) if o['memory'] else hit(i,m) for i in range(k))
        if ok: ex=m; break
    T=ex or n; w=min(px[T-1]); tc=bool(o['ki']) and any(p<o['ki'] for r in px[:T] for p in r)
    r=1 if ex else redeem(w,o['strike'],o['ki'],tc,'A')
    add('ko',[o],ex,'exit'); add('ko',[o],100000*(r-1)+100000*o['rate']/12*T,'pnl')
for _ in range(40):
    init=R(20,900); st=R(.6,1); amt=I(2,40)*10000; cp=R(0,amt*.2); now=init*R(.2,1.3); k=init*st
    sh=0; left=amt
    sh=int(amt//k); left=amt-sh*k
    o=dict(amt=amt,init=init,strike=st,coupon=cp,now=now)
    add('convert',[o],sh,'shares'); add('convert',[o],sh*now+left+cp-amt,'pnl')
    # 回本漲幅：漲到那個價位時損益為 0
    need=((amt-left-cp)/sh)/now-1; add('convert',[o],need,'need')
for _ in range(30):
    full=I(2,36); held=I(1,full); o=dict(amt=100000,kind=random.choice(['pa','flat']),rate=R(.01,.3),full=full,held=held,dep=R(0,.05))
    g=100000*o['rate'] if o['kind']=='flat' else sum(100000*o['rate']/12 for _ in range(held)); rest=sum(100000*o['dep']/12 for _ in range(full-held))
    add('annual',[o],g,'got'); add('annual',[o],g/100000/held*12,'ann'); add('annual',[o],(g+rest)/100000/full*12,'whole')
for _ in range(30):
    o=dict(face=1000000,price=R(.9,.995),strike=R(.75,1),days=I(14,365),fin=R(.4,1.3)); paid=1000000*o['price']
    v=1000000*redeem(o['fin'],o['strike'],0,False,'A'); add('eln',[o],v-paid,'pnl'); add('eln',[o],(1000000-paid)/paid/o['days']*365,'ann')
    add('eln',[dict(o,fin=o['strike']*o['price'])],0,'pnl')
for _ in range(50):
    o=dict(strike=random.choice([1,.95,.9]),ki=random.choice([0,.8,.85]),touched=random.random()<.5,bonus=R(.02,.15),part=R(1,2),fin=R(.5,1.5)); dn=redeem(o['fin'],o['strike'],o['ki'],o['touched'],'A')-1; up=o['fin']>=o['strike']
    add('trio',[o],(o['bonus'] if o['fin']-1<=o['bonus'] else o['fin']-1) if up else dn,'ben'); add('trio',[o],o['bonus'] if up else dn,'dcn'); add('trio',[o],((o['fin']-1)*o['part'] if o['fin']>1 else 0) if up else dn,'booster')
for _ in range(30):
    o=dict(amt=100000,rate=R(.02,.2),days=I(7,180),strike=R(100,160),fin=R(90,180),dep=R(0,.05)); tot=100000+100000*o['rate']/365*o['days']
    v=tot if o['fin']<=o['strike'] else tot*o['strike']/o['fin']; add('dci',[o],v-100000,'pnl')
    add('dci',[dict(o,fin=o['strike']*tot/100000)],0,'pnl')
for _ in range(40):
    y=I(1,7); o=dict(amt=100000,floor=R(.85,1),part=R(.2,1.5),cap=random.choice([0,R(.05,.4)]),years=y,fin=R(.4,1.9),dep=R(0,.05))
    g=max(0,o['fin']-1)*o['part']; g=min(g,o['cap']) if o['cap'] else g; b=100000*(o['floor']+g); add('protect',[o],b,'back'); add('protect',[o],math.exp(math.log(b/100000)/y)-1,'ann')
    d=1
    for _ in range(y): d*=1+o['dep']
    if d>=o['floor'] and not o['cap']: add('protect',[dict(o,fin=1+(d-o['floor'])/o['part'])],100000*d,'back'); add('protect',[o],1+(d-o['floor'])/o['part'],'need')
for _ in range(20):
    y=I(1,8); o=dict(rate=R(0,.06),years=y,floor=R(.9,1),fee=R(0,.03),opt=R(.05,.3)); z=o['floor']
    for _ in range(y): z/=1+o['rate']
    l=1-z-o['fee']; add('build',[o],l,'left'); add('build',[o],max(0,l)/o['opt'],'part')
for _ in range(20):
    t=I(20,252); o=dict(amt=100000,rate=R(.05,.3),months=I(1,12),total=t,inside=I(0,t),fixed=R(.03,.2)); add('range',[o],100000*o['rate']/12*o['months']/t*o['inside'],'got')
for _ in range(40):
    o=dict(amt=100000,kind=random.choice(['steep','inv']),a=R(.01,.06),b=R(.01,.06),base=R(.05,.1),mult=random.choice([1,2,6,10]),floor=random.choice([0,.02]),cap=random.choice([0,.06,.1]),fix=R(.03,.1),fixY=1,years=I(1,10))
    x=(o['a']-o['b'])*o['mult'] if o['kind']=='steep' else o['base']-o['a']*o['mult']; x=max(x,o['floor']); x=min(x,o['cap']) if o['cap'] else x
    add('floater',[o],x,'rate'); add('floater',[o],100000*sum(o['fix'] if y==0 else x for y in range(o['years'])),'total')
for _ in range(40):
    days=I(20,252); g=I(0,20); out=random.choice([0,I(1,days)]); low=I(0,days); o=dict(init=R(50,300),strike=R(.7,.95),per=I(1,50),mult=random.choice([1,2]),days=days,low=low,out=out,gua=g,end=R(30,300))
    run=out or days; sh=0
    for d in range(1,run+1): sh+=o['per']*(o['mult'] if d<=low else 1)
    if out:
        for d in range(run+1,g+1): sh+=o['per']
    add('accum',[o],sh,'shares'); add('accum',[o],sh*o['end']-sh*o['init']*o['strike'],'pnl')
# 蒙地卡羅：用 Python 自己的亂數與每日報酬相乘（不取對數累加）重做
def mc(o,N=6000):
    g=random.Random(99); D=o['months']*21; ko=cv=full=0; ls=0; pn=0
    s=o['vol']/math.sqrt(252); a=math.sqrt(o['corr']); b=math.sqrt(1-o['corr']); dr=math.exp((o['drift']-o['vol']**2/2)/252)
    for _ in range(N):
        p=[1.0]*o['k']; mem=set(); t=False; out=0
        for d in range(1,D+1):
            m=g.gauss(0,1) if o['k']>1 else 0
            p=[x*dr*math.exp(s*(a*m+b*g.gauss(0,1) if o['k']>1 else g.gauss(0,1))) for x in p]
            if o['ki'] and min(p)<o['ki']: t=True
            if d>=21*o['first'] and (o['daily'] or d%21==0):
                now={i for i,x in enumerate(p) if x>=o['ko']}; mem=mem|now if o['memory'] else now
                if len(mem)==o['k']: out=d; break
        c=o['rate']*(out or D)/252
        if out: ko+=1; pn+=c
        else:
            r=redeem(min(p),o['strike'],o['ki'],t,'A'); pn+=r-1+c
            if r<1: cv+=1; ls+=1-r
            else: full+=1
    return ko/N,cv/N,(ls/cv if cv else 0),pn/N
for k,vol,corr,mth,ki,mem,daily in [(1,.45,.5,6,.65,True,True),(2,.45,.5,6,.65,True,True),(3,.5,.4,6,0,True,False),(2,.3,.6,12,.6,False,False),(4,.55,.3,6,.6,False,True)]:
    o=dict(k=k,vol=vol,corr=corr,drift=.03,months=mth,rate=.12,strike=.8,ki=ki,ko=1,first=1,daily=daily,memory=mem,paths=4000); e=mc(o)
    add('odds',[o],e[0],'ko',.035); add('odds',[o],e[1],'conv',.035); add('odds',[o],e[2],'loss',.035); add('odds',[o],e[3],'avg',.015)
C=[c for c in C if c['exp'] is not None]
json.dump(C,open(__file__.replace('cases.py','expected.json'),'w',encoding='utf8'),ensure_ascii=False)
print(len(C))
