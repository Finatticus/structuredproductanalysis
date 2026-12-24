(function(){"use strict";
var F=window.BondFin,NS="http://www.w3.org/2000/svg";
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function n(v,d){if(!isFinite(v))return"無解";return v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d}).replace("-","−").replace(/^−(0(\.0+)?)$/,"$1")}
function sg(v,d){return(v>0&&n(v,d)!==n(0,d)?"+":"")+n(v,d)}
var P=function(v,d){return n(v*100,d==null?2:d)};
function nice(lo,hi,m){if(hi-lo<1e-9)hi=lo+1;var r=(hi-lo)/m,e=Math.pow(10,Math.floor(Math.log10(r))),s=[1,2,2.5,5,10].filter(function(k){return k*e>=r*.999})[0]*e,a=Math.floor(lo/s+1e-9)*s,b=Math.ceil(hi/s-1e-9)*s,o=[];for(var i=0;i<=Math.round((b-a)/s);i++)o.push(+(a+i*s).toFixed(8));o.step=s;return o}
function tick(v,s){var d=0;while(d<5&&Math.abs(+s.toFixed(d)-s)>1e-9)d++;return n(v,d)}
var DA=["","7 4","2 4","9 3 2 3"];
function chart(box,o){var W=Math.max(300,box.clientWidth||640),sm=W<520,H=sm?270:330,fs=sm?12:13,ys=[],lo,hi;
if(o.bars)ys=o.bars.map(function(b){return b[1]}).concat(0);else o.s.forEach(function(s){ys=ys.concat(s.y.filter(isFinite))});(o.pts||[]).forEach(function(p){ys.push(p[1])});if(o.y0!=null)ys.push(o.y0);
lo=Math.min.apply(0,ys);hi=Math.max.apply(0,ys);var yt=nice(lo,hi,5);lo=yt[0];hi=yt[yt.length-1];
var lab=yt.map(function(t){return tick(t,yt.step)}),L=Math.max.apply(0,lab.map(function(l){return l.length*fs*.58}))+12,T=fs*2,Bm=o.bars?fs*(sm?3.6:2.4):fs*3.3,X0=L,X1=W-14,Y0=H-Bm,Y1=T,fy=function(v){return Y0-(v-lo)/(hi-lo)*(Y0-Y1)},h='<svg class="plot" viewBox="0 0 '+W+" "+H+'" role="img" aria-label="'+esc(o.title)+'" data-box="'+[X0,X1,Y1,Y0]+'" style="font-family:var(--num);width:100%;display:block">';
yt.forEach(function(t,i){h+='<line class="'+(t===0?"base":"grid")+'" x1="'+X0+'" x2="'+X1+'" y1="'+fy(t)+'" y2="'+fy(t)+'"/><text class="tick" text-anchor="end" font-size="'+fs+'" x="'+(X0-6)+'" y="'+(fy(t)+fs*.35)+'">'+lab[i]+"</text>"});
h+='<text class="axis" font-size="'+fs+'" x="2" y="'+fs+'">'+esc(o.yl)+"</text>";
if(o.bars){var bw=(X1-X0)/o.bars.length;o.bars.forEach(function(b,i){var x=X0+bw*(i+.5),w=Math.min(38,bw*.6),a=fy(Math.max(0,b[1])),z=fy(Math.min(0,b[1]));h+='<rect class="bar c'+(b[2]||(b[1]<0?2:1))+'" rx="2" x="'+(x-w/2)+'" width="'+w+'" y="'+a+'" height="'+Math.max(.7,z-a)+'"/><text class="lab" text-anchor="middle" font-size="'+fs*.95+'" x="'+x+'" y="'+(b[1]>=0?a-4:z+fs)+'">'+(o.plain?n:sg)(b[1],o.d==null?2:o.d)+"</text>";
var nm=b[0],q=sm&&nm.length>4?[nm.slice(0,Math.ceil(nm.length/2)),nm.slice(Math.ceil(nm.length/2))]:[nm];q.forEach(function(t,j){h+='<text class="tick" text-anchor="middle" font-size="'+(sm?11:fs)+'" x="'+x+'" y="'+(Y0+fs*(1.35+j*1.1)+(lo<0?0:0))+'">'+esc(t)+"</text>"})})}
else{var xs=o.s[0].x,a=xs[0],b=xs[xs.length-1],fx=function(v){return X0+(v-a)/(b-a)*(X1-X0)},xt=nice(a,b,sm?4:7);xt.filter(function(t){return t>=a-1e-9&&t<=b+1e-9}).forEach(function(t){h+='<text class="tick" text-anchor="middle" font-size="'+fs+'" x="'+fx(t)+'" y="'+(Y0+fs*1.35)+'">'+tick(t,xt.step)+"</text>"});
h+='<text class="axis" text-anchor="middle" font-size="'+fs+'" x="'+(X0+X1)/2+'" y="'+(H-fs*.4)+'">'+esc(o.xl)+"</text>";
o.s.forEach(function(s,i){var d="",pen=0;s.x.forEach(function(x,j){var y=s.y[j];if(!isFinite(y)){pen=0;return}d+=(pen?"L":"M")+fx(x).toFixed(1)+","+fy(y).toFixed(1);pen=1});h+='<path class="ln c'+(i+1)+'" d="'+d+'"'+(DA[i]?' stroke-dasharray="'+DA[i]+'"':"")+"/>"});
(o.pts||[]).forEach(function(p){var x=fx(p[0]),e=x>(X0+X1)/2;h+='<circle class="dot c'+(p[3]||1)+'" r="5" cx="'+x+'" cy="'+fy(p[1])+'"/><text class="lab" font-size="'+fs+'" text-anchor="'+(e?"end":"start")+'" x="'+(x+(e?-9:9))+'" y="'+(fy(p[1])-10)+'">'+esc(p[2])+"</text>"})}
h+='<g class="hover"></g></svg>';var lg=o.s&&o.s.length>1?'<div class="legend">'+o.s.map(function(s,i){return'<span><svg width="26" height="10" aria-hidden="true"><line class="ln c'+(i+1)+'" x1="1" x2="25" y1="5" y2="5" stroke-dasharray="'+DA[i]+'"/></svg>'+esc(s.n)+"</span>"}).join("")+"</div>":"";
box.innerHTML=lg+'<div class="tplot">'+h+"</div>";if(o.s&&window.bondHover)window.bondHover(box.querySelector(".tplot"),box.querySelector("svg.plot"),{a:o.s[0].x[0],b:o.s[0].x[o.s[0].x.length-1],x:o.xl,s:o.s.map(function(s){return[s.n,s.x,s.y]})})}
function rng(a,b,k){var o=[];for(var i=0;i<=k;i++)o.push(+(a+(b-a)*i/k).toFixed(6));return o}
var bp="bp";
/* 每個輸入：[鍵, 名稱, 單位, 最小, 最大, 步進, 預設]；利率以 % 輸入 */
var T={
"price-yield":{i:[["c","票面利率","%",0,12,.125,5],["T","剩餘年期","年",1,40,1,10],["y","殖利率","%",-1,15,.05,6]],
 r:function(v){var c=v.c/100,y=v.y/100,p=F.price(c,y,v.T),d=F.modified(c,y,v.T),x=rng(-1,15,64);return{st:[["價格",n(p,3),""],["狀態",Math.abs(p-100)<.005?"平價":p<100?"折價":"溢價",""],["殖利率升 1bp",sg(F.price(c,y+1e-4,v.T)-p,4),"元"],["修正存續期間",n(d,2),"年"]],
 ch:{title:"價格與殖利率",yl:"價格（每百元面額）",xl:"殖利率（%）",s:[{n:"價格",x:x,y:x.map(function(q){return F.price(c,q/100,v.T)})}],pts:[[v.y,p,n(p,2)]]},
 nt:"殖利率"+(v.y>v.c?"高於":v.y<v.c?"低於":"等於")+"票面利率，所以是"+(Math.abs(p-100)<.005?"平價":p<100?"折價":"溢價")+"。再升 100 個基點，價格變成 "+n(F.price(c,y+.01,v.T),2)+"；再降 100 個基點，價格變成 "+n(F.price(c,y-.01,v.T),2)+"。跌的比漲的少，這就是凸性。"}}},
"duration-convexity":{i:[["c","票面利率","%",0,12,.125,4],["T","剩餘年期","年",1,40,1,30],["y","目前殖利率","%",0,12,.05,4],["d","殖利率變動","bp",-300,300,5,100]],
 r:function(v){var c=v.c/100,y=v.y/100,dy=v.d/1e4,p=F.price(c,y,v.T),D=F.modified(c,y,v.T),C=F.convexity(c,y,v.T),e=F.price(c,y+dy,v.T)-p,a=-D*p*dy,b=a+C*p*dy*dy/2,x=rng(-300,300,60);return{st:[["修正存續期間",n(D,2),"年"],["凸性",n(C,1),"年²"],["精確變動",sg(e,3),"元"],["只用存續期間",sg(a,3),"元"],["加上凸性",sg(b,3),"元"]],
 ch:{title:"價格變動的估計",yl:"價格變動（元）",xl:"殖利率變動（bp）",s:[{n:"精確價格",x:x,y:x.map(function(q){return F.price(c,y+q/1e4,v.T)-p})},{n:"只用存續期間",x:x,y:x.map(function(q){return-D*p*q/1e4})},{n:"加上凸性",x:x,y:x.map(function(q){return p*(-D*q/1e4+C*q*q/2e8)})}],pts:[[v.d,e,sg(e,2)]]},
 nt:"直線估計的誤差是 "+n(Math.abs(e-a),3)+" 元，加上凸性後剩 "+n(Math.abs(e-b),3)+" 元。直線永遠在曲線下方，所以只用存續期間會高估跌幅、低估漲幅。"}}},
"curve-shift":{i:[["s","2 年期變動","bp",-150,150,5,0],["m","10 年期變動","bp",-150,150,5,20],["l","30 年期變動","bp",-150,150,5,50]],
 r:function(v){var k=[2,5,10,30],z0=[.038,.039,.042,.045],z=function(t){return F.interp(t,k,z0)},sh=function(t){return F.interp(t,[2,10,30],[v.s,v.m,v.l])/1e4},z1=function(t){return z(t)+sh(t)},up=function(t){return z(t)+1e-4},px=function(T,f){return F.priceCurve(.042,T,f)};
 var d2=px(2,z)-px(2,up),d10=px(10,z)-px(10,up),d30=px(30,z)-px(30,up),w2=d10/2/d2,w30=d10/2/d30,bu=px(10,z1)-px(10,z),ba=w2*(px(2,z1)-px(2,z))+w30*(px(30,z1)-px(30,z)),x=rng(1,30,58);return{st:[["子彈損益",sg(bu,3),"元"],["槓鈴損益",sg(ba,3),"元"],["槓鈴減子彈",sg(ba-bu,3),"元"],["槓鈴配置",n(w2*100,0)+" / "+n(w30*100,0),"2 年／30 年面額"]],
 ch:{title:"曲線變動",yl:"即期利率（%）",xl:"年期",s:[{n:"原始曲線（示意）",x:x,y:x.map(function(t){return z(t)*100})},{n:"變動後",x:x,y:x.map(function(t){return z1(t)*100})}]},
 nt:"子彈是 100 面額的 10 年債；槓鈴用 2 年與 30 年債組成，兩隻腳各出一半的 DV01，總 DV01 與子彈相同。平行移動時兩者幾乎一樣，扭轉時就分出勝負。"}}},
"total-return":{i:[["c","票面利率","%",0,10,.125,5],["y","買進殖利率","%",0,12,.05,5],["T","買進時年期","年",2,30,1,10],["h","持有期","年",.5,10,.5,2],["e","賣出時殖利率","%",0,12,.05,6],["q","再投資利率","%",0,12,.05,5]],
 r:function(v){var h=Math.min(v.h,v.T),r=F.hpr(v.c/100,v.y/100,v.T,h,v.e/100,v.q/100),k=100/r.p0;return{st:[["總報酬",sg(r.total*100,2),"%"],["年化報酬",sg(r.ann*100,2),"%"],["買進價",n(r.p0,2),""],["賣出價",n(r.p1,2),""]],
 ch:{title:"總報酬拆解",yl:"佔買進價（%）",bars:[["票息",r.coupon*k],["再投資",r.reinv*k],["拉回面額",r.pull*k],["利率變動",r.rate*k],["總報酬",r.total*100,7]]},
 nt:(v.h>v.T?"持有期超過年期，以持有到期計算。":"")+(Math.abs(v.e-v.y)<1e-9&&Math.abs(v.q-v.y)<1e-9?"賣出殖利率與再投資利率都等於買進殖利率，因此年化報酬剛好等於買進殖利率。":"年化報酬與買進殖利率相差 "+sg((r.ann-v.y/100)*1e4,0)+" 個基點，差異來自利率變動與再投資。")}}},
"hedged-yield":{i:[["y","外幣債殖利率","%",0,10,.05,4.5],["f","美元短期利率","%",0,8,.05,4.3],["d","台幣短期利率","%",0,5,.05,1.6],["b","基差成本","bp",-50,250,5,50],["n","避險天期","天",30,360,30,90]],
 r:function(v){var c=F.hedgeCost(v.d/100,v.f/100,v.b/1e4,v.n),x=rng(0,8,40);return{st:[["年化避險成本",P(c),"%"],["避險後殖利率",P(v.y/100-c),"%"],["比台幣短率多",sg((v.y/100-c-v.d/100)*1e4,0),"bp"]],
 ch:{title:"美元短期利率與避險後殖利率",yl:"避險後殖利率（%）",xl:"美元短期利率（%）",s:[{n:"避險後殖利率",x:x,y:x.map(function(q){return v.y-100*F.hedgeCost(v.d/100,q/100,v.b/1e4,v.n)})},{n:"台幣短期利率",x:x,y:x.map(function(){return v.d})}],pts:[[v.f,v.y-c*100,P(v.y/100-c)+"%"]]},
 nt:"其中利率差造成的成本約 "+P(c-v.b/1e4)+"%，基差再加 "+P(v.b/1e4)+"%。避險後報酬其實等於「台幣短率加上債券相對美元短率的期限與信用補償，再扣掉基差」。"}}},
"etf-fair":{i:[["N","最近一次正式淨值","元",5,60,.01,26.79],["P","現在市價","元",5,60,.01,25.57],["D","有效存續期間","年",0,20,.1,15.1],["g","公債殖利率變動","bp",-100,100,1,0],["s","利差變動","bp",-100,200,1,0],["x","美元兌台幣漲跌","%",-6,6,.1,-2.6]],
 r:function(v){var b=-v.D*(v.g+v.s)/1e4,f=F.updatedNav(v.N,v.D,(v.g+v.s)/1e4,v.x/100),a=v.P/v.N-1,t=v.P/f-1,w=function(z){return Math.abs(z)<5e-5?"剛好等於淨值":(z>0?"溢價 ":"折價 ")+n(Math.abs(z)*100,2)+"%"};return{st:[["更新後的淨值",n(f,2),"元"],["和舊淨值比",sg(a*100,2),"%"],["和更新後比",sg(t*100,2),"%"]].concat(v.D>=.5?[[t>0?"等於少拿殖利率":"等於多拿殖利率",n(Math.abs(t)/v.D*1e4,0),"bp"]]:[]),
 ch:{title:"表面的差距，拆成三塊",yl:"占淨值（%）",bars:[["表面折溢價",a*100],["債券漲跌造成",(1-1/(1+b))*100*(1+a)],["匯率造成",(1-1/(1+v.x/100))*100*(1+a)/(1+b)],["剩下的折溢價",t*100,7]]},
 nt:(Math.abs(t)>.05||Math.abs(v.g+v.s)>50?"注意：折溢價超過 5%，或殖利率變動超過 50 個基點，直線估計的誤差會變大，先檢查輸入的數字。":"")+"用舊淨值看，是"+w(a)+"；把債券和匯率的變動算進去之後，是"+w(t)+"。"+(a*t<0&&Math.abs(a)>5e-5&&Math.abs(t)>5e-5?"方向相反了：舊淨值給了錯誤的訊號。":"")+"剩下的差距可能來自買賣成本、你輸入的估計誤差，或真正的買賣壓力。"}}},
"auction-read":{i:[["h","最高得標殖利率","%",.1,8,.001,4.769],["w","截止時的 WI","%",.1,8,.001,4.716],["b","投標倍數","倍",1,4,.01,2.24],["b6","前六次平均","倍",1,4,.01,2.44],["p","主要交易商","%",0,60,.1,24.7],["p6","前六次平均","%",0,60,.1,12.8],["T","年期","年",2,30,1,30],["Q","標售金額","十億",10,80,1,24]],
 r:function(v){var t=(v.h-v.w)*100,z=[["tail",-t/.93],["投標倍數",(v.b-v.b6)/.116],["交易商比例",-(v.p-v.p6)/4.2]],c=F.price(v.w/100,v.h/100,v.T,2)-100,W=function(x){return Math.abs(x)<1?"普通":Math.abs(x)<2?(x>0?"偏強":"偏弱"):(x>0?"很強":"很弱")},s=z.filter(function(x){return x[1]>=1}).length,k=z.filter(function(x){return x[1]<=-1}).length;
 return{st:[["tail",sg(t,1),"bp"],["tail 的判斷",W(z[0][1]),""],["投標倍數的判斷",W(z[1][1]),""],["交易商比例的判斷",W(z[2][1]),""],["和 WI 比，財政部收到的錢",sg(c/100*v.Q*10,2),"億美元"]],
 ch:{title:"偏離平常幾個標準差（正數＝需求偏強）",yl:"標準差",bars:z,d:1},
 nt:(k==3?"三個訊號都偏弱。":s==3?"三個訊號都偏強。":k&&s?"訊號互相矛盾，最誠實的結論是「普通」。":k?"有 "+k+" 個訊號偏弱，其餘普通。":s?"有 "+s+" 個訊號偏強，其餘普通。":"三個訊號都在平常範圍，這場標售沒有什麼消息。")+"三個訊號常常說同一件事，不能當成三個獨立的證據。這裡評的是標售當下的需求，不是之後的殖利率。"}}},
"auction-clear":{i:[["Q","標售金額","十億",10,80,1,39],["w","截止時的 WI","%",4.95,5,.001,4.982],["a","投標 4.960%","十億",0,40,1,9],["b","投標 4.965%","十億",0,40,1,8],["c","投標 4.970%","十億",0,40,1,10],["d","投標 4.975%","十億",0,40,1,9],["e","投標 4.980%","十億",0,40,1,12],["f","投標 4.985%","十億",0,40,1,14],["g","投標 4.990%","十億",0,40,1,16]],
 r:function(v){var ks=["a","b","c","d","e","f","g"],B=ks.map(function(k,i){return[4.96+.005*i,v[k]]}),R=F.auctionClear(v.Q,.1,B),all=B.reduce(function(s,x){return s+x[1]},0),sum=0,g=0;B.forEach(function(x,i){sum+=x[0]*R.won[i];g+=R.won[i]});
 if(R.short>1e-9||R.high==null)return{st:[["投標總額",n(all,0),"十億"],["還差",n(R.short,1),"十億"]],ch:{title:"各殖利率的投標金額",plain:1,d:0,yl:"十億美元",bars:B.map(function(x){return[x[0].toFixed(3),x[1]]})},nt:"投標金額不夠，賣不完。真實的美國標售不會只有這七層：主要交易商被期待在合理的價格參與投標，所以會有更多金額排在後面。把任何一層加大看看。"};
 var y=R.high,c=F.auctionCoupon(y),t=(y-v.w)*100,av=sum/g;return{st:[["最高得標殖利率",n(y,3),"%"],["邊際分配比率",n(R.share*100,2),"%"],["新券票面利率",n(c,3),"%"],["新券價格",n(F.price(c/100,y/100,10,2),3),""],["和 WI 比",sg(t,1),"bp"],["投標倍數",n((all+.1)/v.Q,2),"倍"]],
 ch:{title:"從低殖利率收到夠為止",plain:1,d:0,yl:"投標金額（十億美元）",bars:B.map(function(x){return[x[0].toFixed(3),x[1],x[0]<y-1e-9?0:(x[0]>y+1e-9?8:7)]})},
 nt:"比 "+n(y,3)+"% 低的投標全部得標，剛好在這一層的得標 "+n(R.share*100,2)+"%，更高的落空。"+(Math.abs(t)<.05?"結果和 WI 差不多。":t>0?"殖利率比 WI 高 "+n(t,1)+" 個基點，市場叫 tail：標售前先賣 WI 的人，補回來時賺錢。":"殖利率比 WI 低 "+n(-t,1)+" 個基點，市場叫 stop-through：標售前先賣 WI 的人，補回來時賠錢。")+"得標人自己寫的平均是 "+n(av,4)+"%，如果改成各付各的、而且投標完全不變，財政部會少付 "+n((y-av)*100,2)+" 個基點。"}}},
"access-cost":{i:[["y","債券原本的殖利率","%",0,12,.05,5],["h","持有幾年","年",.5,20,.5,3],["u1","甲：進場加價與手續費","%",0,6,.05,2.5],["m1","甲：每年費用","%",0,2,.01,.18],["x1","甲：出場成本","%",0,4,.05,1],["u2","乙：進場加價與手續費","%",0,6,.05,.1],["m2","乙：每年費用","%",0,2,.01,.35],["x2","乙：出場成本","%",0,4,.05,.1]],
 r:function(v){var g=function(i,h){return F.netAccessYield(v.y/100,h,v["u"+i]/100,v["m"+i]/100,v["x"+i]/100)*100},a=g(1,v.h),b=g(2,v.h),x=rng(.5,20,60),d=(v.u1+v.x1)-(v.u2+v.x2),e=v.m2-v.m1,H=e?d/e:NaN,f=function(i){return x.map(function(h){return g(i,h)})};
 return{st:[["甲：扣費後每年",n(a,2),"%"],["乙：扣費後每年",n(b,2),"%"],["甲比乙",sg(a-b,2),"個百分點"],["約幾年打平",H>0&&isFinite(H)?(H>50?"超過 50":n(H,1)):"沒有",H>0&&H<=50?"年":""]],
 ch:{title:"持有越久，一次付的費用越不重要",yl:"扣費後的年化報酬（%）",xl:"持有年數",s:[{n:"甲",x:x,y:f(1)},{n:"乙",x:x,y:f(2)}],pts:[[v.h,a,"甲"],[v.h,b,"乙"]]},
 nt:"持有 "+n(v.h,1)+" 年，"+(Math.abs(a-b)<.005?"兩種管道幾乎一樣。":(a>b?"甲":"乙")+"每年多留下 "+n(Math.abs(a-b),2)+" 個百分點。")+"這裡只比費用，不比兩邊買到的債券風險是否相同。持有到期時，出場成本通常可以設成 0。"}}},
"merton-spread":{i:[["V","資產價值","",50,200,1,100],["D","債務面額","",10,180,1,70],["s","資產波動率","%",5,60,1,20],["T","期間","年",.25,20,.25,5],["r","無風險利率","%",0,8,.1,4]],
 r:function(v){var m=F.merton(v.V,v.D,v.r/100,v.s/100,v.T),x=rng(.25,20,79);return{st:[["信用利差",n(m.spread*1e4,0),"bp"],["違約機率（風險中性）",P(m.pd,1),"%"],["隱含回收率",P(m.rec,1),"%"],["股權價值",n(m.E,2),""],["債務現值",n(m.D,2),""]],
 ch:{title:"利差期限結構",yl:"信用利差（bp）",xl:"期間（年）",y0:0,s:[{n:"模型利差",x:x,y:x.map(function(t){return F.merton(v.V,v.D,v.r/100,v.s/100,t).spread*1e4})}],pts:[[v.T,m.spread*1e4,n(m.spread*1e4,0)+" bp"]]},
 nt:"以債務現值計的槓桿為 "+P(m.D/v.V,0)+"%。"+(v.D<v.V?"資產高於債務面額時，期間趨近於 0，模型利差也趨近於 0：因為模型不允許突然違約。":"資產已低於債務面額，短天期利差會極高。")}}},
"callable-convexity":{i:[["c","票面利率","%",2,9,.25,5],["T","年期","年",4,20,1,10],["f","幾年後可贖回","年",1,10,1,3],["s","利率波動率","%",1,40,1,18],["d","利率平行變動","bp",-300,300,10,-100]],
 r:function(v){var f=Math.min(v.f,v.T-1),pr=function(d,call){var y=Math.max(.0005,.05+d/1e4),ds=[];for(var i=1;i<=v.T;i++)ds.push(Math.pow(1+y,-i));return F.treeValue(F.tree(ds,v.s/100),v.c/100,v.T,call?100:null,f)},a=pr(v.d,0),b=pr(v.d,1),u=pr(v.d+25,1),w=pr(v.d-25,1),u0=pr(v.d+25,0),w0=pr(v.d-25,0),x=rng(-300,300,40);return{st:[["可贖回債",n(b,2),""],["普通債",n(a,2),""],["買權價值",n(a-b,2),""],["有效存續期間",n((w-u)/(2*b*.0025),2),"年"],["普通債存續期間",n((w0-u0)/(2*a*.0025),2),"年"],["有效凸性",n((w+u-2*b)/(b*.0025*.0025),0),""]],
 ch:{title:"價格與利率",yl:"價格",xl:"利率變動（bp）",s:[{n:"可贖回債",x:x,y:x.map(function(q){return pr(q,1)})},{n:"普通債",x:x,y:x.map(function(q){return pr(q,0)})}],pts:[[v.d,b,n(b,2)]]},
 nt:"起始利率為平坦的 5%。"+((w+u-2*b)<0?"目前有效凸性為負：利率再跌，價格漲得越來越少；利率上升，跌幅卻越來越大。":"目前有效凸性為正：贖回的可能性較低，行為接近普通債。")}}},
"carry-roll":{i:[["T","債券年期","年",1,30,.5,5],["h","持有期","月",1,12,1,3],["a","2 年期殖利率","%",0,8,.05,3.8],["b","10 年期殖利率","%",0,8,.05,4.4],["r","Repo 利率","%",0,8,.05,4.1]],
 r:function(v){var cv=function(t){return F.interp(t,[.25,2,10,30],[v.a-(v.b-v.a)*.15,v.a,v.b,v.b+(v.b-v.a)*.4])/100},y=cv(v.T),h=Math.min(v.h/12,v.T-.25),T1=v.T-h,p0=F.priceFrac(y,y,v.T),pc=F.priceFrac(y,y,T1),p1=F.priceFrac(y,cv(T1),T1),cp=100*y*h,fi=-p0*v.r/100*h,roll=p1-pc,tot=cp+fi+p1-p0,dv=(F.priceFrac(y,cv(T1)-1e-4,T1)-F.priceFrac(y,cv(T1)+1e-4,T1))/2,x=rng(1,30,58);return{st:[["Carry",sg(cp+fi+pc-p0,3),"元"],["Roll-down",sg(roll,3),"元"],["合計",sg(tot,3),"元"],["損益兩平",sg(tot/dv,1),"bp"],["殖利率",P(y),"%"]],
 ch:{title:"來源拆解",yl:"每百元面額（元）",d:3,bars:[["利息收入",cp],["融資成本",fi],["拉回面額",pc-p0],["Roll-down",roll],["合計",tot,7]]},
 nt:"持有 "+n(h*12,0)+" 個月後，債券剩 "+n(T1,2)+" 年，曲線不變時殖利率由 "+P(y)+"% 變成 "+P(cv(T1))+"%。"+(tot>0?"殖利率要上升超過 "+n(tot/dv,1)+" 個基點，才會開始虧損。":"即使什麼都沒發生也會虧損，殖利率要下跌 "+n(-tot/dv,1)+" 個基點才能打平。")}}},
"ctd-basis":{i:[["y","市場殖利率","%",1,11,.05,4.3],["s","曲線斜率（每年）","bp",-10,20,1,2],["r","Repo 利率","%",0,10,.05,4.2],["d","距交割天數","天",10,180,5,80]],
 r:function(v){var B=[["A",.0275,6,9],["B",.045,8,0],["C",.04,9,9]],t=v.d/360,o=B.map(function(b){var T=b[2]+b[3]/12,y=(v.y+(T-8)*v.s/100)/100,p=F.priceFrac(b[1],y,T),cf=F.cf(b[1],b[2],b[3]),fw=p*(1+v.r/100*t)-100*b[1]*t;return{n:b[0],c:b[1],T:T,y:y,p:p,cf:cf,fw:fw,q:fw/cf}}),f=Math.min.apply(0,o.map(function(b){return b.q}));o.forEach(function(b){b.gb=b.p-f*b.cf;b.ir=((f*b.cf+100*b.c*t)/b.p-1)/t;b.nb=b.fw-f*b.cf});var ctd=o.filter(function(b){return b.q===f})[0],x=rng(1,11,50),fwd=function(b,yy){var y=(yy+(b.T-8)*v.s/100)/100;return(F.priceFrac(b.c,y,b.T)*(1+v.r/100*t)-100*b.c*t)/b.cf};
 return{st:[["CTD","債券 "+ctd.n,""],["期貨理論價",n(f,3),""],["CTD 總基差",n(ctd.gb,3),"元"],["CTD 隱含 repo",P(ctd.ir),"%"]],
 ch:{title:"遠期價格除以轉換因子",yl:"相對最便宜者多出（元）",xl:"市場殖利率（%）",s:o.map(function(b){return{n:"債券 "+b.n+"（"+n(b.c*100,2)+"%，"+n(b.T,2)+" 年）",x:x,y:x.map(function(q){return fwd(b,q)-Math.min.apply(0,o.map(function(k){return fwd(k,q)}))})}})},
 tb:[["債券","價格","轉換因子","總基差","淨基差","隱含 repo"]].concat(o.map(function(b){return[b.n+(b===ctd?"（CTD）":""),n(b.p,3),n(b.cf,4),n(b.gb,3),n(b.nb,3),P(b.ir)+"%"]})),
 nt:"圖中貼在 0 的那條線就是 CTD。殖利率低於 6% 時，存續期間短的債券較容易成為 CTD；高於 6% 時則相反。籃子為示意。"}}},
"pnl-attribution":{i:[["N","面額","百萬美元",1,100,1,10],["T","年期","年",1,30,1,7],["c","票面利率","%",0,10,.125,5.5],["g","公債殖利率","%",0,10,.05,4.3],["s","信用利差","bp",0,800,5,120],["dg","公債殖利率變動","bp",-200,200,5,25],["ds","利差變動","bp",-200,200,5,-10],["x","美元兌台幣變動","%",-10,10,.1,-1],["m","持有期","月",1,12,1,1]],
 r:function(v){var c=v.c/100,y=v.g/100+v.s/1e4,h=v.m/12,T1=v.T-h,S=32,k=v.N*1e6/100,p0=F.priceFrac(c,y,v.T),pt=F.priceFrac(c,y,T1),cr=100*c*h+pt-p0,dv=(F.priceFrac(c,y-1e-4,T1)-F.priceFrac(c,y+1e-4,T1))/2,cx=(F.priceFrac(c,y+1e-3,T1)+F.priceFrac(c,y-1e-3,T1)-2*pt)/1e-6,dy=(v.dg+v.ds)/1e4,p1=F.priceFrac(c,y+dy,T1),loc=100*c*h+p1-p0,ra=-dv*v.dg,sp=-dv*v.ds,co=cx*dy*dy/2,S1=S*(1+v.x/100),tot=((p0+loc)*S1-p0*S)*k,q=k*S/1e6,fx=p0*v.x/100*q,A=[cr*q,ra*q,sp*q,co*q,fx],sum=A.reduce(function(a,b){return a+b},0);tot/=1e6;return{st:[["總損益",sg(tot,2),"百萬台幣"],["美元損益",sg(loc*k/1e4,1),"萬美元"],["DV01",n(dv*k,0),"美元"],["殘差",sg(tot-sum,3),"百萬台幣"]],
 ch:{title:"損益歸因",yl:"百萬台幣",bars:[["Carry",A[0]],["利率",A[1]],["利差",A[2]],["凸性",A[3]],["匯率",A[4]],["殘差",tot-sum,8],["合計",tot,7]]},
 nt:"期初匯率設為 32（示意）。這裡的 carry 是票息加上殖利率不變時的價格變化，roll-down 因未輸入曲線而不另列。殘差主要是美元損益與匯率變動的交叉項，以及三階以上的價格變動。"}}}
};
/* 代碼檢查器：文字輸入，不用滑桿 */
var CC={US:"美國",CA:"加拿大",GB:"英國",DE:"德國",FR:"法國",IT:"義大利",ES:"西班牙",NL:"荷蘭",BE:"比利時",AT:"奧地利",CH:"瑞士",LU:"盧森堡",IE:"愛爾蘭",SE:"瑞典",NO:"挪威",DK:"丹麥",FI:"芬蘭",JP:"日本",TW:"台灣",HK:"香港",CN:"中國",KR:"南韓",SG:"新加坡",AU:"澳洲",NZ:"紐西蘭",IN:"印度",ID:"印尼",MX:"墨西哥",BR:"巴西",ZA:"南非",KY:"開曼群島",BM:"百慕達",VG:"英屬維京群島",EU:"歐盟"};
var IDS=[["Alphabet 美元債","US02079KAY38"],["Alphabet 歐元債","XS3224609373"],["Reg S，放在美國","USU3455LAC82"],["只有 CUSIP","55302TAD7"],["打錯一碼","US02079KAV38"],["把 0 打成 O","US02O79KAY38"],["兩個字母對調","US02079AKY38"]];
function idcheck(raw){var s=raw.normalize("NFKC").toUpperCase().replace(/[\s\-\u200b-\u200f\u2060\ufeff]/g,""),L=[],st=[],v,ok=function(x){return x.length===12?/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(x)&&F.isinDigit(x.slice(0,11))===+x[11]:/^[A-Z0-9*@#]{8}\d$/.test(x)&&F.cusipDigit(x.slice(0,8))===+x[8]};
if(!s)return{v:"請輸入代碼。",st:st,L:L};
if(s.length!==12&&s.length!==9)return{v:"這是 "+s.length+" 碼。ISIN 應該是 12 碼，CUSIP 應該是 9 碼。",st:st,L:s.length!==8?[]:/^\d+$/.test(s)?[["info","8 位純數字可能是歐洲集保用的共同代碼（Common Code），前面補 0 就是九碼。它不是 ISIN。"]]:[["info","少了一碼。有些系統顯示 CUSIP 時會省略最後的檢查碼。"]]};
var I=s.length===12,good=ok(s),cu;
if(I&&!/^[A-Z]{2}/.test(s))return{v:"ISIN 的前兩碼一定是英文字母。",st:st,L:L};
if(!/\d$/.test(s))return{v:"最後一碼是檢查碼，一定是數字。",st:st,L:L};
if(!(I?/^[A-Z0-9]+$/:/^[A-Z0-9*@#]+$/).test(s))return{v:"含有不該出現的符號，請檢查。",st:st,L:L};
var want=I?F.isinDigit(s.slice(0,11)):F.cusipDigit(s.slice(0,8));
var num=!I&&/^\d+$/.test(s);
if(num&&!good)return{v:"如果這是 CUSIP，檢查碼不對；如果是共同代碼，這裡無法檢查。",st:[["CUSIP 檢查碼",s[8],"應為 "+want]],L:[["info","9 位純數字有兩種可能：美國的 CUSIP，或歐洲集保用的共同代碼（Common Code）。共同代碼不用 CUSIP 的規則。"],["warn","請回到定價單，看它標的是 CUSIP 還是 Common Code。不要自己把共同代碼換成 ISIN：放在歐洲的批次，ISIN 才會是 XS 開頭；放在美國集保的批次也可能有共同代碼，ISIN 卻是 US 開頭。"]]};
v=good?"檢查碼正確，格式像一個"+(I?" ISIN。":" CUSIP。"):"檢查碼不對，這個代碼至少有一個地方錯了。";
if(I){var cc=s.slice(0,2);st=[["開頭兩碼",cc,CC[cc]||(cc==="XS"?"國際證券":"")],["中間九碼",s.slice(2,11),""],["檢查碼",s[11],good?"":"應為 "+want]];
if(cc==="US"||cc==="CA")cu=s.slice(2,11);if(good){
if(cc==="XS")L.push(["info","XS 由 Euroclear 和 Clearstream 編配，代表這一批放在它們共同的存管機構。它不表示發行人在歐洲，也不表示用歐元計價。"]);
else if(cu&&F.cusipDigit(cu.slice(0,8))===+cu[8])L.push(["ok","中間九碼本身就是一個 CUSIP："+cu+"，它的檢查碼也正確。"]);
else if(cu){v="ISIN 的檢查碼通過，但裡面的 CUSIP 檢查碼不對。這個代碼很可能打錯了。";L.push(["warn","美國和加拿大的 ISIN，中間九碼就是 CUSIP，有自己的檢查碼。"+cu+" 的最後一碼應該是 "+F.cusipDigit(cu.slice(0,8))+"，不是 "+cu[8]+"。兩道檢查只過一道，請回到定價單重抄。"]);return{v:v,st:st,L:L}}
else L.push(["info","中間九碼是當地的證券代碼。長度不到九碼時，前面會補 0。"]);if(cc!=="US"&&cc!=="CA"&&cc!=="XS"&&/^[A-Z][A-Z0-9]{7}\d$/.test(s.slice(2,11))&&F.cusipDigit(s.slice(2,10))===+s[10])L.push(["ok","中間九碼也符合國際版 CUSIP（CINS）的檢查規則："+s.slice(2,11)+"。"])}}
else{cu=s;st=[["發行人",s.slice(0,6),""],["哪一檔",s.slice(6,8),""],["檢查碼",s[8],good?"":"應為 "+want]];if(good)L.push(["info",/^\d/.test(s)?"換成 ISIN：美國證券是 US"+s+F.isinDigit("US"+s)+"。加拿大證券則以 CA 開頭，檢查碼也會不同。":"這是國際版的 CUSIP，轉成 ISIN 時開頭兩碼不一定是 US，請查說明書。"]);if(good&&num)L.push(["info","純數字的九碼，也可能是歐洲集保的共同代碼（Common Code），只是剛好符合 CUSIP 的規則。請看定價單標的是哪一種。"])}
if(good&&cu&&/^[A-Z]/.test(cu)){L.push(["info","九碼的第一碼是字母 "+cu[0]+"，屬於國際版的 CUSIP（CINS）。"+(cu[0]==="U"?"U 代表美國發行人，常見於放在美國集保的 Reg S 債券。":"")])}
if(good)L.push(["warn","檢查碼正確，只代表沒有常見的打字錯誤，不代表這檔證券存在，也不代表就是你要的那一檔。請再核對發行人、票面利率和到期日。"]);
else{var c=[],add=function(x,w){if(x!==s&&ok(x)&&!c.some(function(q){return q[0]===x}))c.push([x,w])},o=I?2:0;
add(s.slice(0,o)+s.slice(o).replace(/O/g,"0").replace(/I/g,"1"),"把字母 O、I 改成數字 0、1");
for(var i=0;i<s.length-1;i++)add(s.slice(0,i)+s[i+1]+s[i]+s.slice(i+2),"第 "+(i+1)+" 和第 "+(i+2)+" 碼對調");
c.slice(0,4).forEach(function(q){L.push(["info","會不會是 "+q[0]+"？（"+q[1]+"）"])});L.push(["warn",(c.length?"上面只是猜測。":"")+"不要直接把檢查碼改成 "+want+"，錯的通常是前面某一碼。請回到定價單重抄。"])}
return{v:v,st:st,L:L}}
T["id-check"]={m:function(el,more){var w=document.createElement("div"),id="t"+Math.random().toString(36).slice(2,7);
w.innerHTML='<div class="chips" role="group" aria-label="試試這些代碼"><span>試試這些代碼</span>'+IDS.map(function(p){return'<button type="button" aria-pressed="false" data-c="'+p[1]+'">'+p[0]+"</button>"}).join("")+'</div><label class="idin" for="'+id+'">ISIN 或 CUSIP<input id="'+id+'" type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" value="'+IDS[0][1]+'"></label><div class="tout"><p class="verdict" aria-live="polite"></p><dl class="tstat"></dl><ul class="chk"></ul></div>';
el.insertBefore(w,more);var q=w.querySelector("input"),B=w.querySelectorAll("button");
function draw(){var r=idcheck(q.value),d=w.querySelector(".tstat");w.querySelector(".verdict").textContent=r.v;d.hidden=!r.st.length;d.innerHTML=r.st.map(function(s){return"<div><dt>"+s[0]+"</dt><dd>"+esc(s[1])+(s[2]?"<small>"+s[2]+"</small>":"")+"</dd></div>"}).join("");
w.querySelector(".chk").innerHTML=r.L.map(function(x){return'<li class="'+x[0]+'"><b>'+{ok:"沒問題",warn:"要注意",info:"說明"}[x[0]]+"</b><span>"+esc(x[1])+"</span></li>"}).join("");B.forEach(function(b){b.setAttribute("aria-pressed",b.dataset.c===q.value)})}
q.addEventListener("input",draw);B.forEach(function(b){b.addEventListener("click",function(){q.value=b.dataset.c;draw()})});draw()}};
/* 三家評等合成：選單輸入 */
var SPR="AAA AA+ AA AA− A+ A A− BBB+ BBB BBB− BB+ BB BB− B+ B B− CCC+ CCC CCC− CC C".split(" "),MDR="Aaa Aa1 Aa2 Aa3 A1 A2 A3 Baa1 Baa2 Baa3 Ba1 Ba2 Ba3 B1 B2 B3 Caa1 Caa2 Caa3 Ca C".split(" "),
PD=[[0,.34,.67],[0,.13,.37],[.02,.33,.83],[.02,.27,.59],[.04,.35,.83],[.05,.39,1.13],[.05,.42,1.07],[.09,.79,1.83],[.13,1.09,2.5],[.21,2.4,4.5],[.27,2.9,5.51],[.44,5.05,9.33],[.87,8.28,14.67],[1.83,12.88,19.62],[2.69,14.69,21.04],[5.16,22.03,27.9]],
AG=["穆迪","標普","惠譽"],REX=[["甲骨文（2026 年 11 月）",8,9,8],["兩家在線上、一家在線下",10,9,9],["兩家評等，剛好分歧",10,9,-1],["戴爾（2026 年 6 月）",8,7,7],["只有一家評等",-1,10,-1]];
function rclass(a,ice){var N=function(i){return SPR[i]+"／"+MDR[i]},f=function(x){return(ice?F.averageRating:F.indexRating)(x.map(function(i){return i<0?null:i}))},q=f(a),L=[],n=a.filter(function(i){return i>=0}).length;
if(q===null)return{v:"三家都沒有評等，無法合成。",st:[],L:[["info","沒有任何公開評等的債券，多數以評等分類的指數不會收。"]]};
var ig=q<10,d1=[],d2=[],gone=[],up=[];
a.forEach(function(i,k){if(i<0)return;var t=function(v){var b=a.slice();b[k]=v;return f(b)},z;
if(ig){if(t(Math.min(20,i+1))>9)d1.push(AG[k]);else if(t(Math.min(20,i+2))>9)d2.push(AG[k]);z=t(-1);if(z!==null&&z>9)gone.push(AG[k])}else if(i>0&&t(i-1)<10)up.push(AG[k])});
L.push(["info",ice?(n===1?"只有一家評等，直接採用。":n+" 家評等換成數字後取平均，四捨五入。"):n===3?"三家都有評等，取中間那一個。":n===2?"只有兩家評等，取較低的那一個。":"只有一家評等，直接採用。"]);
if(d1.length)L.push(["warn","只要"+(d1.length===3?"任何一家":d1.join("或"))+"單獨再降一級，就會掉到高收益。"]);
if(d2.length)L.push(["warn",(d2.length===3?"任何一家":d2.join("或"))+"單獨一次降兩級，就會掉到高收益。標普歷史上每次降評平均是 1.7 級。"]);
if(gone.length)L.push(["warn","如果"+gone.join("或")+"撤銷評等，剩下的合成後會變成高收益。"]);
if(ig&&n===1)L.push(["warn","只有一家評等。它一撤銷，就完全沒有評等。"]);
if(ig&&!d1.length&&!d2.length&&!gone.length&&n>1)L.push(q===9?["info",ice?"已經在投資等級最後一級。任何一家單獨降一到兩級都還在線上，再多就可能跨線。":"已經在投資等級最後一級，但要兩家以上變動，才會跨線。"]:["ok","任何一家單獨降一到兩級，或撤銷評等，都還是投資等級。"]);
if(up.length)L.push(["info","只要"+up.join("或")+"單獨升一級，就會回到投資等級。"]);
if(!ig&&a.some(function(i){return i>=0&&i<10}))L.push(["info","雖然有機構給投資等級，合成後仍然算高收益。"]);
var st=[[ig?"離高收益":"離投資等級",ig?10-q:q-9,"級"]],d=PD[q]||(q<19?[26.12,46.53,50.43]:null);
if(d){st.push(["1 年違約率",n1(d[0]),"%"],["5 年違約率",n1(d[1]),"%"],["10 年違約率",n1(d[2]),"%"]);L.push(["info","違約率是標普 1981 到 2024 年全球**發行人**評等的平均，不是這一檔債的預測，也不適合套用在次順位債。".replace(/\*\*/g,"")+(q>15?"CCC+ 以下合併計算。":q<7?"高評等的違約很少，相鄰等級的順序可能顛倒。":"")])}else L.push(["info","CC 與 C 代表違約已經很接近，或已經發生，標普沒有單獨列出這兩級的長期違約率。"]);
return{v:"合成評等是 "+N(q)+"，屬於"+(ig?"投資等級":"高收益")+"。",st:st,L:L}}
function n1(x){return x.toFixed(2)}
T["rating-class"]={m:function(el,more){var w=document.createElement("div"),id="t"+Math.random().toString(36).slice(2,7),op=function(S){return'<option value="-1">沒有評等</option>'+S.map(function(x,i){return'<option value="'+i+'">'+x+"</option>"}).join("")};
w.innerHTML='<div class="chips" role="group" aria-label="試試這些情況"><span>試試這些情況</span>'+REX.map(function(p,i){return'<button type="button" aria-pressed="false" data-i="'+i+'">'+p[0]+"</button>"}).join("")+'</div><div class="rsel">'+AG.map(function(x,k){return'<label for="'+id+k+'">'+x+'<select id="'+id+k+'">'+op(k?SPR:MDR)+"</select></label>"}).join("")+'<label for="'+id+'r">合成規則<select id="'+id+'r"><option value="0">彭博：取中間</option><option value="1">ICE：取平均</option></select></label></div><div class="tout"><p class="verdict" aria-live="polite"></p><dl class="tstat"></dl><ul class="chk"></ul></div>';
el.insertBefore(w,more);var A4=w.querySelectorAll("select"),S=[A4[0],A4[1],A4[2]],R4=A4[3],B=w.querySelectorAll("button"),set=function(p){for(var k=0;k<3;k++)S[k].value=p[k+1]};
function draw(){var a=[].map.call(S,function(s){return+s.value}),r=rclass(a,R4.value==='1'),d=w.querySelector(".tstat");w.querySelector(".verdict").textContent=r.v;d.hidden=!r.st.length;d.innerHTML=r.st.map(function(s){return"<div><dt>"+s[0]+"</dt><dd>"+s[1]+"<small>"+s[2]+"</small></dd></div>"}).join("");
w.querySelector(".chk").innerHTML=r.L.map(function(x){return'<li class="'+x[0]+'"><b>'+{ok:"沒問題",warn:"要注意",info:"說明"}[x[0]]+"</b><span>"+x[1]+"</span></li>"}).join("");B.forEach(function(b){var p=REX[b.dataset.i];b.setAttribute("aria-pressed",a.every(function(x,k){return x===p[k+1]}))})}
A4.forEach(function(s){s.addEventListener("change",draw)});B.forEach(function(b){b.addEventListener("click",function(){set(REX[b.dataset.i]);draw()})});set(REX[0]);draw()}};
function mount(el){var d=T[el.dataset.tool];if(!d)return;if(d.m){d.m(el,el.querySelector(".tmore"));return}var id="t"+Math.random().toString(36).slice(2,7),more=el.querySelector(".tmore"),v={},w=document.createElement("div");
w.innerHTML='<div class="tin">'+d.i.map(function(a){return'<label for="'+id+a[0]+'"><span class="row"><span>'+a[1]+'</span><span class="num"><input type="number" id="'+id+a[0]+'" data-k="'+a[0]+'" min="'+a[3]+'" max="'+a[4]+'" step="'+a[5]+'" value="'+a[6]+'"> '+a[2]+'</span></span><input type="range" aria-label="'+a[1]+'" data-k="'+a[0]+'" min="'+a[3]+'" max="'+a[4]+'" step="'+a[5]+'" value="'+a[6]+'"></label>'}).join("")+'</div><dl class="tstat" aria-live="polite"></dl><div class="tch"></div><div class="ttb"></div><p class="tnote"></p><button type="button" class="treset">回到預設範例</button>';
el.insertBefore(w,more);var st=w.querySelector(".tstat"),ch=w.querySelector(".tch"),nt=w.querySelector(".tnote"),tb=w.querySelector(".ttb");d.i.forEach(function(a){v[a[0]]=a[6]});
function draw(){var r=d.r(v);st.innerHTML=r.st.map(function(s){return"<div><dt>"+s[0]+"</dt><dd>"+s[1]+(s[2]?"<small>"+s[2]+"</small>":"")+"</dd></div>"}).join("");chart(ch,r.ch);nt.textContent=r.nt;tb.innerHTML=r.tb?'<div class="tw"><table>'+r.tb.map(function(q,i){return"<tr>"+q.map(function(c,j){return i?"<td"+(j?' class="r"':"")+">"+c+"</td>":"<th"+(j?' class="r"':"")+">"+c+"</th>"}).join("")+"</tr>"}).join("")+"</table></div>":""}
w.addEventListener("input",function(e){var k=e.target.dataset.k;if(!k)return;var a=d.i.filter(function(q){return q[0]===k})[0],x=parseFloat(e.target.value);if(!isFinite(x))return;x=Math.min(a[4],Math.max(a[3],x));v[k]=x;w.querySelectorAll('[data-k="'+k+'"]').forEach(function(i){if(i!==e.target)i.value=x});draw()});
w.addEventListener("change",function(e){var k=e.target.dataset.k;if(k)e.target.value=v[k]});
w.querySelector(".treset").addEventListener("click",function(){d.i.forEach(function(a){v[a[0]]=a[6];w.querySelectorAll('[data-k="'+a[0]+'"]').forEach(function(i){i.value=a[6]})});draw()});
draw();var lw=el.clientWidth,tm;addEventListener("resize",function(){if(Math.abs(el.clientWidth-lw)>8){lw=el.clientWidth;clearTimeout(tm);tm=setTimeout(draw,120)}})}
window.bondTools=T;window.bondUI={chart:chart,n:n,sg:sg,esc:esc};document.querySelectorAll(".tool[data-tool]").forEach(mount);
})();
