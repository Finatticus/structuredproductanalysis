"""獨立重算（不共用 calc.js 的寫法），產生 expected.json 給瀏覽器比對。"""
import json, itertools, random
random.seed(116)
def seg(x, bands):            # 逐段累加，而非速算差額
    t=lo=0
    for hi,r in bands:
        if x>lo: t+=(min(x,hi)-lo)*r
        lo=hi
    return t
INF=float('inf')
INC=[(61,.05),(138,.12),(277,.2),(519,.3),(INF,.4)]
EST=[(5621,.1),(11242,.15),(INF,.2)]; GIF=[(2811,.1),(5621,.15),(INF,.2)]
US=[(1e4,.18),(2e4,.2),(4e4,.22),(6e4,.24),(8e4,.26),(1e5,.28),(15e4,.3),(25e4,.32),(5e5,.34),(75e4,.37),(1e6,.39),(INF,.4)]
C=[]
def add(fn,args,exp,path=None): C.append(dict(fn=fn,args=args,exp=exp,path=path))
for x in [0,61,61.01,100,138,277,519,520,1500]: add('inc',[x],seg(x,INC),'tax')
for x in [0,60000,300000,1e6,3e6]: add('usEstate',[x],max(0,seg(x,US)-13000),'tax')
for x in [273,274,3084,3085,6000,9000]: add('gift',[x],seg(max(0,x-273),GIF),'tax')
for tot,g,y in [(3000,2,1),(3000,2,2),(3000,2,6),(6168,2,1)]: add('giftPlan',[tot,g,y],seg(max(0,tot/g/y-273),GIF)*g*y,'tax')
def est(tot,sp,k,minor,par,dis,dep,debt,cl):
    d=1492+138+(553 if sp else 0)+56*(k+minor)+138*par+693*dis+56*dep+debt+(cl if sp else 0); return seg(max(0,tot-d),EST)
for a in [(2295,1,2,0,0,0,0,0,0),(2296,1,2,0,0,0,0,0,0),(6000,1,2,3,0,0,0,0,0),(6000,0,2,0,0,0,0,0,0),(20000,1,3,11,1,1,2,500,3000)]:
    t,sp,k,m,p,di,de,db,cl=a
    add('estate',[dict(total=t,spouse=bool(sp),kids=k,minorYears=[m],parents=p,disabled=di,dependents=de,debt=db,claim=cl)],est(*a),'tax')
def amt(net,os,death,oth,reg,ft):
    o=os if os>=100 else 0; dd=max(0,death-3740); b=max(0,net+o+dd+oth-750)*.2
    if b<=reg: return 0
    return b-reg-min(ft,(b-reg)*o/(o+dd+oth) if o+dd+oth else 0)
for net,os,de,ot,reg,ft in [(200,1000,0,0,24.69,0),(200,1000,0,0,24.69,30),(100,0,6000,0,7.73,0),(400,99,0,0,76.99,0),(300,900,5000,200,46.99,500),(2000,300,0,0,705.09,0)]:
    add('amt',[dict(net=net,overseas=os,death=de,insOther=ot,div28=0,unlisted=0,noncash=0,foreignTax=ft,regular=reg)],amt(net,os,de,ot,reg,ft),'extra')
def hl(p,c,f,l,y,sp='',who='res'):
    f=max(f,min(.03*p,30)); b=max(0,p-c-f-l)
    if who=='non': return b*(.45 if y<=2 else .35)
    if sp=='self' and y>=6: return max(0,b-400)*.1
    r=.45 if y<=2 else .35 if y<=5 else .2 if y<=10 else .15
    if sp=='force' and y<=5: r=.2
    return b*r
for a in [(2500,1800,0,50,7),(2500,1800,0,50,7,'self'),(2500,1800,0,50,2),(2500,1800,0,50,5),(2500,1800,0,50,5,'force'),(2500,1800,0,50,10.1),(2500,1800,100,50,3,'','non'),(800,900,0,0,1),(5000,1500,0,1950,11),(2000,600,0,0,3)]:
    p,c,f,l,y=a[:5]; sp=a[5] if len(a)>5 else ''; w=a[6] if len(a)>6 else 'res'
    add('house',[dict(price=p,cost=c,fee=f,land=l,years=y,special=sp,who=w)],hl(*a),'tax')
def lv(now,prev,cpi,cost,y,self_=False):
    b=prev*cpi/100; a=max(0,now-b-cost)
    if self_: return a*.1
    k=.4 if y>40 else .3 if y>30 else .2 if y>20 else 0
    if a<=b: return a*.2
    if a<=2*b: return a*(.3-.1*k)-b*(.1-.1*k)      # 官方速算公式
    return a*(.4-.2*k)-b*(.3-.3*k)
for a in [(1000,300,120,0,15),(1000,300,120,0,15,True),(3000,1000,105,0,11),(2000,300,110,50,25),(2000,300,110,0,35),(2000,300,110,0,45),(500,400,100,0,5)]:
    add('lvit',[dict(now=a[0],prev=a[1],cpi=a[2],cost=a[3],years=a[4],self=len(a)>5)],lv(*a[:5],len(a)>5),'tax')
base=dict(low=True,control=False,group=100,family=50,own=50,loss=0,reserve=0,substance=False,other=0,net=0,regular=0)
add('cfc',[dict(base,profit=20000,sum=20000)],1850,'extra')
add('cfc',[dict(base,profit=700,sum=700)],0,'extra')
add('cfc',[dict(base,profit=700,sum=1400,own=100,other=600)],110,'extra')
add('cfc',[dict(base,profit=20000,sum=20000,family=9,own=9)],0,'extra')
add('overseasHouse',[5000,0,0,False,True,0],145.09,'tax'); add('overseasHouse',[5000,0,0,False,False,0],0,'tax')
for city,kind,n,e in [(True,'other',5,.042),(True,'other',2,.032),(False,'other',1,.026),(False,'other',2,.032),(False,'other',7,.048),(True,'rent',5,.02),(True,'rent',4,.015),(True,'self',1,.012),(True,'self1',1,.01)]: add('houseRate',[city,kind,n],e)
add('shares',[True,3,2,False],1,'free' ) if False else None
add('shares',[True,3,2,False],.75,'free'); add('shares',[True,3,2,True],1-.25-1/6,'free'); add('shares',[True,1,2,False],.5,'free'); add('shares',[True,4,2,False],1-1/3-1/9,'free'); add('shares',[False,0,0,False],1,'free')
add('nhi',['div',5,1,0,0],.1055,'fee'); add('nhi',['div',1.99,4,0,0],0,'fee'); add('nhi',['part',3.09,1,0,0],3.09*.0211,'fee'); add('nhi',['bonus',5,1,4.58,15],1.68*.0211,'fee'); add('nhi',['div',2000,1,0,0],21.1,'fee')
for k,e in [('none',3.42),('public',1.368),('social',.96),('pro',(1.4*.47+.5*.57)*12*.2)]: add('rent',[dict(kind=k,month=2.5,real=0,rate=.2)],e,'tax')
add('retire',['once',1000,25],242.5,'income'); add('retire',['once',500,25],0,'income'); add('retire',['once',1200,25],(1035-515)/2+165,'income'); add('retire',['year',100,0],10.6,'income')
add('holding',[1000,.4,.2],91,'corp'); add('holding',[1000,.4,.2],280,'person'); add('holding',[1000,.4,.2],218,'off')
add('days',[120,120,120],180,'total'); add('days',[122,122,122],True,'resident'); add('days',[30,365,365],False,'resident')
# 綜所稅：窮舉 (股利2) × (夫妻5) × (條件扣除 用/不用)，全部重寫
def it(o):
    m=o['married']; W=[max(0,o['sal1']-22.7),max(0,o['sal2']-22.7) if m else 0]; I=[o['int1'],o['int2'] if m else 0]; O=[o['oth1'],o['oth2'] if m else 0]; D=[o['div1'],o['div2'] if m else 0]
    ppl=(2 if m else 1); n70=min(o['age70'],ppl); own=[15.15 if i<n70 else 10.1 for i in range(2)]
    ex=sum(own[:ppl])+15.15*(o['kids']+o['dep70'])+10.1*o['dep']; ded=max(o['itemized'],13.6*ppl)
    sp=(15+22.5*(o['pre']-1) if o['pre'] else 0)+2.5*o['college']+22.7*o['disabled']; sv=min(27,sum(I)); cond=18*o['ltc']+min(18,o['rent'])
    N=ppl+o['kids']+o['dep']+o['dep70']; best=INF
    for d28 in (0,1):
        for md in ['j']+([('w',0),('w',1),('a',0),('a',1)] if m else []):
            for c in (cond,0):
                if d28 and c: continue
                diff=max(0,22*N-ex-ded-sp-sv-c); total=sum(W)+sum(I)+sum(O)+(0 if d28 else sum(D))
                if md=='j': parts=[total-ex-ded-sp-sv-c-diff]
                else:
                    k,i=md
                    if k=='w': a=W[i]-own[i]; A=W[i]; s=0
                    else:
                        s=min(I[i],27-min(27,I[1-i])); A=W[i]+I[i]+O[i]+(0 if d28 else D[i]); a=A-own[i]-s
                    parts=[a,total-A-(ex-own[i])-ded-sp-(sv-s)-c-diff]
                parts=[max(0,x) for x in parts]
                if c and max(parts)>138: continue
                t=sum(seg(x,INC) for x in parts)+(sum(D)*.28 if d28 else -min(8,.085*sum(D)))
                best=min(best,t)
    return best
z=dict(married=True,sal1=120,sal2=80,int1=0,int2=0,oth1=0,oth2=0,div1=0,div2=0,age70=0,kids=2,pre=1,dep=0,dep70=0,college=0,disabled=0,ltc=0,rent=0,itemized=0)
S=[z,dict(z,married=False,sal1=46.4,sal2=0,kids=0,pre=0),dict(z,dep=3,kids=0,pre=0,college=1,sal1=200)]
for _ in range(120):
    r=random.choice; kids=r([0,1,2,3])
    S.append(dict(married=r([True,False]),sal1=r([0,40,90,150,300,800]),sal2=r([0,50,100,250]),int1=r([0,5,30]),int2=r([0,10,40]),oth1=r([0,30,200]),oth2=r([0,60]),div1=r([0,20,150,900]),div2=r([0,50]),age70=r([0,1,2]),kids=kids,pre=random.randint(0,kids),dep=r([0,1,2]),dep70=r([0,1]),college=r([0,1]),disabled=r([0,0,1]),ltc=r([0,0,1]),rent=r([0,20]),itemized=r([0,45])))
for o in S: add('income',[o],it(o),'tax')
json.dump(C,open('expected.json','w'),default=float); print(len(C),'組；雙薪例',round(it(z),3))
