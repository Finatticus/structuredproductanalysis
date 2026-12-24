"""獨立重算（逐筆現金流、Decimal/牛頓法，不照抄 calc.js），產生 expected.json 給 test.html 比對。"""
import json, random
random.seed(2027)
C=[]
def add(fn,args,exp,path): C.append(dict(fn=fn,args=args,exp=exp,path=path))
def fvrate(cf):
    """以期末終值為 0 的利率：cf=[(年, 金額)]，掃描後用割線法"""
    T=max(t for t,_ in cf); g=lambda r:sum(a*(1+r)**(T-t) for t,a in cf)
    if all(a>=0 for _,a in cf) or all(a<=0 for _,a in cf): return None
    r=-.95; step=.005; prev=g(r)
    while r<1:
        cur=g(r+step)
        if prev==0: return r
        if prev*cur<0:
            a,b=r,r+step
            for _ in range(90):
                m=(a+b)/2
                if g(a)*g(m)<=0: b=m
                else: a=m
            return (a+b)/2
        r+=step; prev=cur
    return None
R=random.uniform; I=random.randint
for _ in range(25):
    o=dict(month=R(1,8),years=I(1,30),debt=R(0,2000),edu=R(0,400),funeral=50,assets=R(0,1500),ins=R(0,800),wage=random.choice([0,3,4.58,6]),work=I(0,35),old=random.random()<.5)
    wg=min(o['wage'],4.58); lab=0
    if wg:
        lab=wg*35 if o['old'] else wg*5+sum(max(wg*1.55*o['work']/100,.3) for _ in range(12*o['years']))
    sp=sum(o['month'] for _ in range(12*o['years']))+o['debt']+o['edu']+50
    add('need',[o],lab,'labor'); add('need',[o],max(0,sp-o['assets']-o['ins']-lab),'gap')
for _ in range(20):
    o=dict(term=R(.2,3),whole=R(2,9),payYears=I(5,20),termYears=I(10,40),r=R(0,.08),n=I(5,50),cash=R(50,400))
    a=sum(o['whole']*(1+o['r'])**(o['n']-t) for t in range(min(o['payYears'],o['n'])))-sum(o['term']*(1+o['r'])**(o['n']-t) for t in range(min(o['termYears'],o['n'])))
    add('termwhole',[o],a,'acct'); add('termwhole',[o],a-o['cash'],'diff')
for _ in range(25):
    it=[[I(0,300)*1000,I(0,200)*1000,I(0,200)*1000] for _ in range(3)]; sh=random.random()<.6
    pay=sum(min(x,a+b) if sh else min(x,a)+min(x,b) for x,a,b in it); tot=sum(x for x,_,_ in it)
    add('medical',[it,sh],pay,'pay'); add('medical',[it,sh],max(0,tot-pay),'self')
for _ in range(20):
    o=dict(ping=R(10,60),unit=R(8,20),ins=R(10,900),loss=R(5,900)); V=o['ping']*o['unit']; L=min(V,o['loss'])
    e=min(o['ins'],L if o['ins']>=.6*V else L*o['ins']/(.6*V)); add('fire',[o],e,'pay')
for _ in range(25):
    n=I(3,30); k=I(1,n); pr=R(1,30); ann=random.choice([0,0,R(.1,2)]); fr=I(1,n); end=pr*k*R(.6,1.9); dep=R(0,.04)
    cf=[(t,-pr) for t in range(k)]+[(n,end)]+([(t,ann) for t in range(fr,n+1)] if ann else [])
    add('saving',[dict(prem=pr,pay=k,n=n,end=end,ann=ann,**{'from':fr},dep=dep)],fvrate(cf),'rate')
    add('saving',[dict(prem=pr,pay=k,n=n,end=end,ann=ann,**{'from':fr},dep=dep)],sum(pr*(1+dep)**(n-t) for t in range(k))-(sum(ann*(1+dep)**(n-t) for t in range(fr,n+1)) if ann else 0),'dep')
for _ in range(15):
    o=dict(prem=R(1,20),pay=I(1,20),decl=R(.02,.045),pre=R(0,.02),load=R(0,.1),sc=R(0,.2),scYears=I(1,10),n=I(1,30)); k=min(o['pay'],o['n'])
    for key,i in (('a',o['decl']),('b',o['pre'])):
        v=sum(o['prem']*(1-o['load'])*(1+i)**(o['n']-t) for t in range(k)); left=max(0,o['scYears']+1-o['n']); e=v*(1-o['sc']*left/o['scYears'])
        add('ivr',[o],e,key+'.end'); add('ivr',[o],fvrate([(t,-o['prem']) for t in range(k)]+[(o['n'],e)]),key+'.rate')
for _ in range(20):
    n=I(2,25); k=I(0,n); o=dict(cash=R(5,100),prem=R(1,20),left=k,n=n,end=0,alt=R(0,.05)); o['end']=(o['cash']+k*o['prem'])*R(.8,1.8)
    add('keep',[o],fvrate([(0,-o['cash'])]+[(t,-o['prem']) for t in range(k)]+[(n,o['end'])]),'rate')
    add('keep',[o],o['cash']*(1+o['alt'])**n+sum(o['prem']*(1+o['alt'])**(n-t) for t in range(k)),'alt')
for _ in range(20):   # 沒有保額時有封閉解；有保額時逐年重算
    n=I(1,35); k=I(1,n); o=dict(prem=R(2,20),pay=k,n=n,g=R(0,.08),front=R(0,.06),fee=R(0,.03),sum=0,type='A',coi=15,up=.07,ffront=R(0,.03),ffee=R(0,.02))
    q=lambda fr,fe:sum(o['prem']*(1-fr)*((1+o['g'])*(1-fe))**(n-t) for t in range(k))
    add('ulfee',[o],q(o['front'],o['fee']),'ul.end'); add('ulfee',[o],q(o['ffront'],o['ffee']),'fund.end'); add('ulfee',[o],q(0,0),'zero')
for _ in range(25):
    n=I(5,50); k=I(3,20); o=dict(prem=R(2,15),pay=k,n=n,g=R(-.02,.07),front=.04,fee=.015,sum=R(50,800),type=random.choice('AB'),coi=R(8,40),up=R(.04,.1),ffront=.01,ffee=0)
    acc=0; lapse=0; tot=0
    for y in range(n):
        acc+= (o['prem']*.96 if y<k else 0)
        nar=o['sum'] if o['type']=='B' else max(o['sum'],acc)-acc
        cost=nar*(o['coi']*(1+o['up'])**y/10000)
        if cost>acc: lapse=y+1; acc=0; break
        tot+=cost; acc=(acc-cost)*(1+o['g'])*.985
    add('ulfee',[o],acc,'ul.end'); add('ulfee',[o],lapse,'ul.lapse'); add('ulfee',[o],tot,'ul.coi')
for _ in range(20):
    o=dict(amt=R(10,100),rate=R(.02,.08),value=R(60,200),grow=R(0,.03),repay=random.choice([0,0,R(1,15)]))
    d=o['amt']; stop=0 if d>o['value'] else None
    for t in range(1,41):
        d=max(0,d*(1+o['rate'])-o['repay'])
        if stop is None and d>o['value']*(1+o['grow'])**t: stop=t
        if t==10: add('loan',[o],d,'D.10')
    add('loan',[o],stop,'stop')
for _ in range(20):
    n=I(3,25); k=I(1,n); o=dict(prem=R(1000,30000),pay=k,n=n,end=0,now=R(28,34),fxEnd=R(24,40)); o['end']=o['prem']*k*R(.8,1.7)
    path=lambda e,t:o['now']*(1-t/n)+e*t/n
    add('fx',[o],fvrate([(t,-o['prem']*path(o['fxEnd'],t)) for t in range(k)]+[(n,o['end']*o['fxEnd'])]),'rate')
    # 兩平匯率解析解：end*e = Σ prem(now(1-t/n)+e t/n)
    A=sum(1-t/n for t in range(k)); B=sum(t/n for t in range(k)); den=o['end']-o['prem']*B
    e=o['prem']*o['now']*A/den
    if 0<e<o['now']*4.9 and den>0: add('fx',[o],e,'even')
for _ in range(20):
    o=dict(lump=R(50,800),year=0,age=I(55,75),guar=random.choice([0,10,15,20]),inf=0); o['year']=o['lump']*R(.03,.08); die=o['age']+I(1,40); y=max(die-o['age'],o['guar'])
    C.append(dict(fn='annuity',args=[o],exp=fvrate([(0,-o['lump'])]+[(t,o['year']) for t in range(1,y+1)]),path='rate',call=die))
for _ in range(25):
    a=I(25,60); r=I(60,70); r=max(r,a+1); e=r+I(5,35); o=dict(age=a,ret=r,end=e,month=R(2,10),wage=R(3,5),work=I(5,40),bal=R(0,300),salary=R(3,20),self=random.choice([0,.06]),r1=R(0,.05),r2=random.choice([0,.02,.035]),save=R(0,1000))
    w=min(o['wage'],4.58); lab=0
    if o['work']>=15: lab=max(w*o['work']*1.55/100,w*o['work']*.775/100+.3)*(1-.04*(65-r) if r<=65 else 1+.04*(r-65))
    con=min(o['salary'],15)*12*(.06+o['self']); N=r-a
    bal=o['bal']*(1+o['r1'])**N+sum(con/2*(1+o['r1'])**(N-t)+con/2*(1+o['r1'])**(N-t-1) for t in range(N))
    m=(e-r)*12; pv=sum((1+o['r2'])**(-j/12) for j in range(1,m+1)); pen=bal/pv; gap=max(0,o['month']-lab-pen)
    add('retire',[o],lab,'labor'); add('retire',[o],pen,'pen'); add('retire',[o],max(0,gap*pv-o['save']),'short')
for _ in range(15):
    o=dict(cost=R(.02,.04),yt=R(.015,.04),over=R(.3,.8),yo=R(.03,.06),match=R(0,.5),h=R(0,1),hc=R(0,.04))
    # 以 100 元資產拆三塊
    ov=100*o['over']; fxp=ov*o['match']; tw=ov-fxp; hd=tw*o['h']
    e=((100-ov)*o['yt']+fxp*o['yo']+hd*(o['yo']-o['hc'])+(tw-hd)*o['yo']-100*o['cost'])/100
    add('spread',[o],e,'base')
json.dump(C,open('expected.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print(len(C))
