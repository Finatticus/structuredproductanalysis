/* 影響因子專區的三個工具：漲跌模擬器、漲跌原因拆解、合理價格檢核。計算在 finance.js。 */
(function(){"use strict";
var F=window.BondFin,U=window.bondUI,n=U.n,sg=U.sg,esc=U.esc,uid=0;
function el(h){var d=document.createElement("div");d.innerHTML=h;return d.firstElementChild}
function stats(a){return a.map(function(s){return"<div><dt>"+s[0]+"</dt><dd>"+s[1]+(s[2]?"<small>"+s[2]+"</small>":"")+"</dd></div>"}).join("")}
function lines(a){return'<ul class="chk">'+a.map(function(x){return'<li class="'+x[0]+'"><b>'+{ok:"沒問題",warn:"要注意",info:"說明"}[x[0]]+"</b><span>"+x[1]+"</span></li>"}).join("")+"</ul>"}
/* 數字欄位：[鍵, 名稱, 單位, 最小, 最大, 步進, 滑桿?, 說明] */
function field(a,v){var id="f"+(++uid);return'<label for="'+id+'"><span class="row"><span>'+a[1]+'</span><span class="num"><input type="number" id="'+id+'" data-k="'+a[0]+'" min="'+a[3]+'" max="'+a[4]+'" step="'+a[5]+'" value="'+v+'"> '+a[2]+"</span></span>"+(a[6]?'<input type="range" aria-label="'+a[1]+'" data-k="'+a[0]+'" min="'+a[3]+'" max="'+a[4]+'" step="'+a[5]+'" value="'+v+'">':"")+(a[7]?"<small>"+a[7]+"</small>":"")+"</label>"}
function form(box,groups,v,draw){groups.forEach(function(g){var s=el('<fieldset class="fs"><legend>'+g[0]+'</legend><div class="tin">'+g[1].map(function(a){return field(a,v[a[0]])}).join("")+"</div></fieldset>");box.appendChild(s)});
var D={};groups.forEach(function(g){g[1].forEach(function(a){D[a[0]]=a})});
box.addEventListener("input",function(e){var k=e.target.dataset.k;if(!k||!D[k])return;var x=parseFloat(e.target.value);if(!isFinite(x))return;x=Math.min(D[k][4],Math.max(D[k][3],x));v[k]=x;box.querySelectorAll('[data-k="'+k+'"]').forEach(function(i){if(i!==e.target)i.value=x});draw()});
box.addEventListener("change",function(e){var k=e.target.dataset.k;if(k&&D[k])e.target.value=v[k]});
return function(o){Object.keys(o).forEach(function(k){v[k]=o[k];box.querySelectorAll('[data-k="'+k+'"]').forEach(function(i){i.value=o[k]})});draw()}}
function chips(title,list,fn){var c=el('<div class="chips" role="group" aria-label="'+title+'"><span>'+title+"</span></div>");list.forEach(function(p,i){var b=document.createElement("button");b.type="button";b.textContent=p.name;b.setAttribute("aria-pressed","false");b.addEventListener("click",function(){c.querySelectorAll("button").forEach(function(x){x.setAttribute("aria-pressed",x===b)});fn(p,i)});c.appendChild(b)});c.clear=function(){c.querySelectorAll("button").forEach(function(x){x.setAttribute("aria-pressed","false")})};c.pick=function(i){c.querySelectorAll("button")[i].setAttribute("aria-pressed","true")};return c}
function onResize(box,draw){var w=box.clientWidth,t;addEventListener("resize",function(){if(Math.abs(box.clientWidth-w)>8){w=box.clientWidth;clearTimeout(t);t=setTimeout(draw,120)}})}
function out(box){var o=el('<div class="tout"><p class="verdict" aria-live="polite"></p><dl class="tstat"></dl><div class="tch"></div><div class="ttb"></div></div>');box.appendChild(o);return{v:o.querySelector(".verdict"),st:o.querySelector(".tstat"),ch:o.querySelector(".tch"),tb:o.querySelector(".ttb")}}
var M={};

/* ---------- 工具一：漲跌模擬器 ---------- */
var BONDS=[
{name:"10 年期公債",gov:1,c:5,T:10,g:5,s:0,d:"沒有信用利差，只受公債殖利率影響。"},
{name:"30 年期公債",gov:1,c:5.375,T:30,g:5.4,s:0,d:"年期最長，利率一動就最有感。"},
{name:"BBB 級公司債 10 年",c:6.25,T:10,g:5,s:120,d:"投資等級裡最多人買的一群。"},
{name:"低票面老債 25 年",c:2.75,T:25,g:5.4,s:120,d:"2021 年低利時代發行的長債，現在價格遠低於 100。"},
{name:"BB 級高收益債 7 年",c:7,T:7,g:4.9,s:210,d:"利息較高，對景氣與公司消息敏感。"},
{name:"B 級高收益債 5 年",c:8.875,T:5,g:4.85,s:400,d:"年期短，但公司消息的影響很大。"}];
var SCEN=[
{name:"2008 年金融海嘯",dg:-107,dm:264,t:"2008-09-12 到 12-05：公債殖利率 3.74% → 2.67%，Baa 公司債 7.17% → 8.74%。公債漲，公司債卻大跌。"},
{name:"2013 年縮減購債恐慌",dg:132,dm:-26,t:"2013-05-02 到 09-05：公債殖利率 1.66% → 2.98%，Baa 公司債 4.47% → 5.53%。跌的主因是利率，信用反而穩定。"},
{name:"2020 年疫情",dg:-64,dm:218,t:"2020-02-19 到 03-20：公債殖利率 1.56% → 0.92%，Baa 公司債 3.61% → 5.15%。一個月內利差大幅拉開。"},
{name:"2022 年快速升息",dg:273,dm:49,t:"2021-12-30 到 2022-10-24：公債殖利率 1.52% → 4.25%，Baa 公司債 3.37% → 6.59%。公債與公司債一起大跌，無處可躲。這裡用 10 年期公債的變動；同一段時間，30 年期只升 247 個基點，所以 30 年期債會被高估。"},
{name:"2023 年矽谷銀行倒閉",dg:-43,dm:35,t:"2023-03-08 到 03-13：公債殖利率 3.98% → 3.55%，Baa 公司債 5.77% → 5.69%。公債大漲，公司債只跟到一點點。"},
{name:"2025 年對等關稅",dg:6,dm:27,t:"2025-04-02 到 04-08：公債殖利率 4.20% → 4.26%，Baa 公司債 5.93% → 6.26%。這次公債沒有發揮避險作用，兩者一起跌。"},
{name:"全部歸零",dg:0,dm:0,t:""}];
M["price-move"]=function(box){var v={c:6.25,T:10,g:5,s:120,dg:50,dm:30,dc:0,dl:0,fx:0,m:0},gov=0,note="",set;
var b1=chips("先選一檔債券",BONDS,function(p){gov=p.gov||0;note="";set({c:p.c,T:p.T,g:p.g,s:p.s})}),b2=chips("套用真實事件",SCEN,function(p){note=p.t;set({dg:p.dg,dm:p.dm,dc:0,dl:0})});box.appendChild(b1);
var fb=document.createElement("div");
set=form(fb,[["發生了什麼事",[["dg","公債殖利率變動","基點",-300,300,1,1,"央行、物價、公債供給"],["dm","同類債利差變動","基點",-200,600,1,1,"大家變膽小就變大"],["dc","這家公司自己的消息","基點",-200,1000,5,1,"降評、財報、被收購"],["dl","買賣熱度","基點",-100,300,5,1,"沒人想買就變大"],["m","持有幾個月","個月",0,24,1,1,"時間會帶來利息"],["fx","美元對台幣","%",-15,15,.5,1,"正數代表美元升值"]]],["這檔債券",[["c","票面利率","%",0,15,.125],["T","剩餘年期","年",.5,40,.5],["g","目前公債殖利率","%",0,12,.05],["s","目前信用利差","基點",0,1500,5]]]],v,function(){draw()});
box.appendChild(b2);box.appendChild(fb);var o=out(box);
function draw(){var h=Math.min(v.m/12,v.T),P=[v.dg,gov?0:v.dm,gov?0:v.dc,v.dl].map(function(x){return x/1e4}),c=v.c/100,y=v.g/100+(gov?0:v.s/1e4),r=F.move(c,y,v.T,h,P),us=r.total/r.p0,tw=(1+us)*(1+v.fx/100)-1,hb=v.m>0?h:Math.min(1,v.T),be=F.breakeven(c,y,v.T,hb),dp=r.p1-r.p0;
var nm=["公債殖利率","同類債利差","公司自己的消息","買賣熱度"],big=0;r.parts.forEach(function(x,i){if(Math.abs(x)>Math.abs(r.parts[big]))big=i});
o.v.textContent="價格從 "+n(r.p0,2)+" 變成 "+n(r.p1,2)+"，"+(Math.abs(dp)<.005?"沒有變動":(dp<0?"跌 ":"漲 ")+n(Math.abs(dp),2)+" 元")+"。"+(Math.abs(r.parts[big])>.005?"影響最大的是「"+nm[big]+"」。":"");
o.st.innerHTML=stats([["價格變動",sg(dp/r.p0*100,2),"%"],["領到的利息",sg(r.coupon,2),"元"],["美元總報酬",sg(us*100,2),"%"],["換回台幣後",sg(tw*100,2),"%"],[n(hb*12,0)+" 個月內能承受",isFinite(be)&&v.T-hb>1e-6?sg(be*1e4,0):"不適用",isFinite(be)&&v.T-hb>1e-6?"基點":""]]);
U.chart(o.ch,{title:"每個因素讓價格漲跌多少",yl:"元（每 100 元面額）",bars:[["公債利率",r.parts[0]],["同類利差",r.parts[1]],["公司消息",r.parts[2]],["買賣熱度",r.parts[3]],["時間經過",r.roll,3],["價格合計",dp,7]]});
var L=[];if(note)L.push(["info",note]);if(gov&&(v.dm||v.dc))L.push(["info","公債沒有信用利差，所以「同類債利差」和「公司消息」不計入。"]);
if(v.T-h<=1e-6)L.push(["info","持有期已經到期，價格以 100 計算。"]);
if(!gov&&(v.s+v.dm+v.dc+v.dl)>=1000)L.push(["warn","利差已經超過 1,000 個基點。市場這時多半不再用殖利率算價格，而是看違約後能拿回幾成，這裡的數字只能參考。"]);
if(Math.abs(v.fx)>0)L.push(["info","美元"+(v.fx>0?"升值":"貶值")+" "+n(Math.abs(v.fx),1)+"%，讓換回台幣的報酬"+(tw>=us?"多":"少")+"了 "+n(Math.abs(tw-us)*100,2)+" 個百分點。"]);
L.push(["info",v.T-hb>1e-6?"「能承受」的意思是：殖利率在 "+n(hb*12,0)+" 個月後高出這麼多基點時，跌掉的價格剛好等於領到的利息。":"這檔債在 "+n(hb*12,0)+" 個月內就到期。只要沒有違約，到期拿回 100，殖利率怎麼變都不影響最後的金額。"]);o.tb.innerHTML=lines(L)}
b1.pick(2);draw();onResize(box,draw)};

/* ---------- 工具二：漲跌原因拆解 ---------- */
var WHY=[
{name:"範例：公債惹的禍",c:5.25,T:8,m:1,p0:98.72,p1:95.4,g0:4.5,g1:5,s0:95,s1:97,ba:.3},
{name:"範例：同類一起跌",c:5.25,T:8,m:1,p0:98.72,p1:95.35,g0:4.5,g1:4.35,s0:95,s1:165,ba:.5},
{name:"範例：只有它跌",c:5.25,T:8,m:1,p0:98.72,p1:92.1,g0:4.5,g1:4.55,s0:95,s1:100,ba:.75},
{name:"範例：看起來跌，其實是雜訊",c:5.25,T:8,m:0,p0:98.72,p1:98.4,g0:4.5,g1:4.51,s0:95,s1:96,ba:.6}];
M["why-moved"]=function(box){var v=JSON.parse(JSON.stringify(WHY[0]));delete v.name;var set,ch=chips("先看範例（數字是示意）",WHY,function(p){var q=JSON.parse(JSON.stringify(p));delete q.name;set(q)});box.appendChild(ch);var fb=document.createElement("div");
set=form(fb,[["這檔債券",[["c","票面利率","%",0,15,.125],["T","之前的剩餘年期","年",.5,40,.1],["m","過了幾個月","個月",0,24,.5],["ba","買賣價差","元",0,5,.05,0,"賣出價減買進價"]]],["之前",[["p0","價格（淨價）","元",5,200,.05],["g0","同年期公債殖利率","%",-1,15,.01],["s0","同類債的利差","基點",0,2000,1]]],["現在",[["p1","價格（淨價）","元",5,200,.05],["g1","同年期公債殖利率","%",-1,15,.01],["s1","同類債的利差","基點",0,2000,1]]]],v,function(){draw()});box.appendChild(fb);var o=out(box);
function draw(){var c=v.c/100,h=v.m/12;if(h>=v.T){o.v.textContent="經過的時間已經超過剩餘年期，請檢查輸入。";o.st.innerHTML=o.ch.innerHTML=o.tb.innerHTML="";return}
var y0=F.ytm(v.p0,c,v.T),y1=F.ytm(v.p1,c,v.T-h),dg=(v.g1-v.g0)/100,ds=(v.s1-v.s0)/1e4,own=y1-y0-dg-ds;if(!isFinite(y0)||!isFinite(y1)){o.v.textContent="這組價格算不出殖利率。價格離 100 太遠、又快到期時，這個方法不能用，請先檢查輸入。";o.st.innerHTML=o.ch.innerHTML=o.tb.innerHTML="";return}var r=F.move(c,y0,v.T,h,[dg,ds,own]),dp=v.p1-v.p0,S0=(y0-v.g0/100)*1e4,S1=(y1-v.g1/100)*1e4,w=r.parts[2],A=[["公債殖利率",r.parts[0]],["同類債",r.parts[1]],["它自己",w]],big=A.slice().sort(function(a,b){return Math.abs(b[1])-Math.abs(a[1])})[0],noise=Math.abs(w)<=Math.max(.05,v.ba);
var tiny=Math.abs(dp)<=v.ba,mk=r.parts[0]+r.parts[1]+r.roll,mv=Math.abs(dp)<.005?"價格沒有變":"價格只"+(dp<0?"跌":"漲")+" "+n(Math.abs(dp),2)+" 元";o.v.textContent=tiny&&!noise?mv+"，但不代表沒事。公債、同類債和時間經過，本來會讓它"+(mk<0?"跌":"漲")+" "+n(Math.abs(mk),2)+" 元，它自己卻"+(w<0?"多跌":"多漲")+"了 "+n(Math.abs(w),2)+" 元，兩邊幾乎抵銷。值得去查原因。":Math.abs(dp)<.005?"價格沒有變，它自己也沒有異常。":tiny?mv+"，沒有超過買賣價差 "+n(v.ba,2)+" 元，可能只是報價的誤差，先不用找原因。":("價格"+(dp<0?"跌":"漲")+" "+n(Math.abs(dp),2)+" 元，最大的原因是「"+big[0]+"」。")+(noise?"扣掉公債與同類債之後，它自己只差 "+n(Math.abs(w),2)+" 元，沒有超過買賣價差，可能只是報價的誤差。":"扣掉公債與同類債之後，它自己還"+(w<0?"多跌":"多漲")+"了 "+n(Math.abs(w),2)+" 元，值得去查原因。");
o.st.innerHTML=stats([["殖利率",n(y0*100,2)+" → "+n(y1*100,2),"%"],["它的利差",n(S0,0)+" → "+n(S1,0),"基點"],["同類債利差",n(v.s0,0)+" → "+n(v.s1,0),"基點"],["它自己多變動",sg(own*1e4,0),"基點"]]);
U.chart(o.ch,{title:"價格漲跌的來源",yl:"元（每 100 元面額）",bars:[["公債利率",r.parts[0]],["同類利差",r.parts[1]],["它自己",w],["時間經過",r.roll,3],["合計",dp,7]]});
var L=[];
if(!noise)L.push(["warn",w<0?"它跌得比同類多。依序查：①公司有沒有新公告或財報；②評等或展望有沒有改；③有沒有發新債或收購消息；④最近有沒有大筆賣出；⑤條款有沒有特別的地方（次順位、可停止付息）。":"它漲得比同類多。依序查：①有沒有公開收購或提前贖回；②有沒有被收購、升評；③是不是被指數納入；④報價會不會是舊的。"]);
else L.push(["ok","它自己的部分在買賣價差之內。不必急著找公司的壞消息。"]);
if(!tiny&&Math.abs(r.parts[0])>Math.abs(r.parts[1])&&Math.abs(r.parts[0])>Math.abs(w))L.push(["info",dp<0?"主因是公債。這種跌法和公司好壞無關；如果打算抱到到期，而公司沒變差，之後價格會慢慢往 100 靠。":"主因是公債。公債在漲，把它一起帶上來，不代表公司變好。"]);
if(!tiny&&Math.abs(r.parts[1])>=Math.abs(r.parts[0])&&Math.abs(r.parts[1])>Math.abs(w))L.push(["info",r.parts[1]<0?"主因是同類債的利差。先看是整個市場變膽小，還是這個產業出事。":"主因是同類債的利差縮小。先看是整個市場變大膽，還是這個產業有好消息。"]);
if(S0<0||S1<0)L.push(["warn","算出來的利差是負的。請檢查公債年期是否對得上，或這檔債有免稅、可轉換等特別條款。"]);
if(S1>=1000)L.push(["warn","利差超過 1,000 個基點，市場可能在算違約後能拿回幾成，用殖利率拆解會失真。"]);
L.push(["info","領到的利息沒有算在價格漲跌裡。這段時間的利息約 "+n(100*c*h,2)+" 元。"]);o.tb.innerHTML=lines(L)}
ch.pick(0);draw();onResize(box,draw)};

/* ---------- 工具三：合理價格檢核 ---------- */
var KT=[[.25,"3 個月"],[1,"1 年"],[2,"2 年"],[3,"3 年"],[5,"5 年"],[7,"7 年"],[10,"10 年"],[20,"20 年"],[30,"30 年"]],
C1=[4.45,4.74,4.85,4.85,4.86,4.92,5.02,5.44,5.41],C0=[3.78,3.85,4.05,4.09,4.18,4.31,4.45,4.96,4.95],
FAIR=[
{name:"真實案例：Dell 2034 年債",v:{c:5,T:7.66,P:99.404,ba:.25,tol:10,al:0,as:0,ca:0,ct:0,cp:100},k:C0,p:[["Dell 2031",5.08,4.847],["Dell 2037",10.67,5.343]],t:"2026 年 6 月 11 日，Dell 同一天發了三檔債。拿 2031 年和 2037 年那兩檔，來檢查中間的 2034 年債定價合不合理。公債用當天的殖利率。"},
{name:"示意：看起來便宜",v:{c:5.5,T:8,P:95.5,ba:.5,tol:10,al:0,as:0,ca:0,ct:0,cp:100},k:C1,p:[["同業甲",6,5.95],["同業乙",7.5,6.02],["同業丙",9,6.12],["同業丁",10,6.18]],t:"示意數字。便宜一定有原因，算出來之後要去找原因，不是馬上買。"},
{name:"示意：可提前贖回",v:{c:7.5,T:7,P:104,ba:.75,tol:15,al:0,as:0,ca:1,ct:1,cp:102},k:C1,p:[["同級甲",5,6.9],["同級乙",6.5,7.0],["同級丙",8,7.15]],t:"示意數字。價格高於贖回價時，要用「一年後就被贖回」來算，不能只看到期殖利率。"},
{name:"空白：填我自己的債",v:{c:5,T:10,P:100,ba:.5,tol:10,al:0,as:0,ca:0,ct:0,cp:100},k:C1,p:[["同類債一",8,6.1],["同類債二",10,6.2],["同類債三",12,6.3]],t:"公債殖利率先填了 2026 年 12 月 22 日的數字。使用時請換成當天的數字，同類債也要換成你查到的。"}];
M["fair-price"]=function(box){var v=JSON.parse(JSON.stringify(FAIR[0].v)),K=C0.slice(),peers=FAIR[0].p.map(function(x){return x.slice()}),q=2,note=FAIR[0].t,set,kv={};
function load(p){note=p.t;K=p.k.slice();peers=p.p.map(function(x){return x.slice()});q=2;sel.value="2";kf.querySelectorAll("input").forEach(function(i,j){i.value=K[j]});rows();set(JSON.parse(JSON.stringify(p.v)))}
var ch=chips("從範例開始",FAIR,load);box.appendChild(ch);var fb=document.createElement("div");
set=form(fb,[["第一步　你要檢查的債",[["c","票面利率","%",0,15,.001],["T","剩餘年期","年",.3,40,.01],["P","報價（淨價）","元",5,200,.001,0,"要買看賣出價，要賣看買進價"],["ba","買賣價差","元",0,5,.05]]]],v,function(){draw()});box.appendChild(fb);
var sel=el('<select><option value="2">半年付息一次</option><option value="1">一年付息一次</option><option value="4">每季付息一次</option></select>'),sl=el("<label><span>付息方式</span></label>");sl.appendChild(sel);fb.querySelector(".tin").appendChild(sl);sel.addEventListener("change",function(){q=+sel.value;draw()});
var kf=el('<fieldset class="fs"><legend>第二步　當天的公債殖利率</legend><div class="kgrid">'+KT.map(function(k,i){return'<label><span>'+k[1]+'</span><input type="number" step="0.01" min="-2" max="20" value="'+K[i]+'" aria-label="'+k[1]+'公債殖利率"></label>'}).join("")+'</div><p class="hint">單位 %。每天的數字在<a class="ext" href="https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve" rel="noopener" target="_blank">美國財政部網站</a>。</p></fieldset>');box.appendChild(kf);
kf.addEventListener("input",function(){kf.querySelectorAll("input").forEach(function(i,j){var x=parseFloat(i.value);if(isFinite(x))K[j]=x});draw()});
var pf=el('<fieldset class="fs"><legend>第三步　找二到五檔「同類債」</legend><div class="prow phead"><span>名稱</span><span>剩餘年期</span><span>殖利率 %</span><span></span></div><div class="plist"></div><button type="button" class="padd">加一檔</button><p class="hint">同類的意思：評等相近、同產業、同幣別、同順位，都不能提前贖回。同一家公司的其他債最好。</p></fieldset>');box.appendChild(pf);var pl=pf.querySelector(".plist");
function rows(){pl.innerHTML=peers.map(function(p,i){return'<div class="prow"><input type="text" data-i="'+i+'" data-j="0" value="'+esc(p[0])+'" aria-label="第 '+(i+1)+' 檔名稱"><input type="number" data-i="'+i+'" data-j="1" step="0.01" min="0.1" max="40" value="'+p[1]+'" aria-label="第 '+(i+1)+' 檔剩餘年期"><input type="number" data-i="'+i+'" data-j="2" step="0.01" min="-2" max="50" value="'+p[2]+'" aria-label="第 '+(i+1)+' 檔殖利率"><button type="button" data-x="'+i+'" aria-label="刪除第 '+(i+1)+' 檔">刪除</button></div>'}).join("");pf.querySelector(".padd").disabled=peers.length>=6}
pl.addEventListener("input",function(e){var d=e.target.dataset;if(d.i==null)return;if(d.j==="0")peers[d.i][0]=e.target.value;else{var x=parseFloat(e.target.value);peers[d.i][d.j]=isFinite(x)?x:NaN}draw()});
pl.addEventListener("click",function(e){var x=e.target.dataset.x;if(x==null)return;peers.splice(+x,1);rows();draw()});
pf.querySelector(".padd").addEventListener("click",function(){peers.push(["新的一檔",+n(v.T,1),NaN]);rows();draw()});
var fc=document.createElement("div"),s2=form(fc,[["第四步　特別情況（沒有就保持 0）",[["al","比同類難賣，多要","基點",-100,300,5,0,"成交少、發行量小填正數"],["as","順位或條款較差，多要","基點",-200,500,5,0,"次順位填正數，有擔保填負數"],["ct","最早幾年後可贖回","年",0,30,.1,0,"0 代表現在就可以"],["cp","贖回價格","元",100,120,.125],["tol","容許誤差","基點",0,50,1,0,"差距小於這個就算合理"]]]],v,function(){draw()});box.appendChild(fc);var cs=el('<select><option value="0">不行</option><option value="1">可以，照固定價格</option></select>'),cl=el("<label><span>可以提前贖回嗎</span></label>");cl.appendChild(cs);var tn=fc.querySelector(".tin");tn.insertBefore(cl,tn.children[2]);cs.addEventListener("change",function(){v.ca=+cs.value;draw()});var s1=set;set=function(o){v.ca=o.ca;cs.value=o.ca;s2(o);s1(o)};
var o=out(box);
function draw(){var c=v.c/100,bey=function(z){return 2*(Math.pow(1+z/q,q/2)-1)},unb=function(z){return q*(Math.pow(1+z/2,2/q)-1)},xs=KT.map(function(k){return k[0]}),gy=function(t){return F.interp(t,xs,K)/100},y=F.ytm(v.P,c,v.T,q),W=v.T,red=100,yw=y,isC=v.ca>=1&&v.ct>0&&v.ct<v.T;
if(isC){var yc=F.ytm(v.P,c,v.ct,q,v.cp);if(yc<y){yw=yc;W=v.ct;red=v.cp}}
var ps=peers.filter(function(p){return p[1]>0&&isFinite(p[2])}).map(function(p){return[p[1],(p[2]/100-gy(p[1]))*1e4,p[0]]}),f=F.fit(ps,W),g=gy(W),yb=bey(yw),sp=(yb-g)*1e4,L=[];
if(!isFinite(yw)||!f){o.v.textContent=f?"這個價格算不出殖利率，請檢查輸入。":"請至少填一檔同類債的年期與殖利率。";o.st.innerHTML=o.ch.innerHTML=o.tb.innerHTML="";return}
var fs=f.at+v.al+v.as,band=Math.max(v.tol,f.sd),yf=g+fs/1e4,pr=function(z){return F.pv(c,unb(z),W,q,red)},pf0=pr(yf),lo=pr(yf+band/1e4),hi=pr(yf-band/1e4),d=sp-fs,dp=v.P-pf0,cheap=d>0,inn=Math.abs(d)<=band,now=v.ca>=1&&v.ct<=0&&v.P>v.cp,cap=v.ca>=1&&!now&&cheap&&!inn&&W===v.T&&v.ct<v.T&&pf0>v.cp;
o.v.textContent=now?"這檔債現在就可能被贖回。報價 "+n(v.P,2)+" 高於贖回價 "+n(v.cp,2)+"，一旦被贖回，馬上少拿 "+n(v.P-v.cp,2)+" 元，不能用下面的到期殖利率判斷貴或便宜。":sp>=1000?"利差超過 1,000 個基點。這個價格反映的多半是「違約後能拿回多少」，不能用這個方法判斷貴或便宜。":cap?"公司"+(v.ct>0?" "+n(v.ct,1)+" 年後":"隨時")+"可以用 "+n(v.cp,2)+" 買回，價格很難漲到同類債算出來的 "+n(pf0,2)+"。它看起來便宜，多半是在補償贖回權，不能當成真的便宜。":isC&&!inn?"用最早贖回日計算，它的利差是 "+n(sp,0)+" 個基點，比同類"+(cheap?"多":"少")+" "+n(Math.abs(d),0)+" 個。"+(cheap?"先查為什麼便宜。":"能賺的利差不多，要問自己值不值得承擔被贖回的風險。"):(inn?"落在合理區間內。":(cheap?"比同類便宜":"比同類貴")+"約 "+n(Math.abs(d),0)+" 個基點（"+n(Math.abs(dp),2)+" 元）。")+(inn?"報價 "+n(v.P,2)+"，用同類債推算的合理價約 "+n(pf0,2)+"。":cheap?"先去找便宜的原因。找不到，也可能只是你還沒找到。":"先想想它為什麼值得比較貴，也可以多問一家報價。");
o.st.innerHTML=stats([[now?"到期殖利率":"它的殖利率",n(yb*100,2),"%"],["同年期公債",n(g*100,2),"%"],["它的利差",n(sp,0),"基點"],["合理利差",n(fs,0),"基點"],["合理價格",now||sp>=1000||cap?"不適用":n(lo,2)+"～"+n(hi,2),now||sp>=1000||cap?"":"元"]]);
var all=ps.map(function(p){return p[0]}).concat(W),a=Math.max(0,Math.min.apply(0,all)-1),b=Math.max.apply(0,all)+1,x=[],i;for(i=0;i<=40;i++)x.push(+(a+(b-a)*i/40).toFixed(4));
U.chart(o.ch,{title:"利差和年期的關係",yl:"利差（基點）",xl:"剩餘年期",s:[{n:"同類債的合理利差",x:x,y:x.map(function(t){return f.f(t)+v.al+v.as})}],pts:ps.map(function(p){return[p[0],p[1],p[2].length>11?p[2].slice(0,10)+"…":p[2],1]}).concat([[W,sp,"你的債",2]])});
if(note)L.push(["info",note]);
if(isC&&W<v.T)L.push(["warn","用到期日算是 "+n(bey(y)*100,2)+"%，用最早贖回日算只有 "+n(yb*100,2)+"%。以較低的為準，因為公司會挑對它有利的做法。"]);
if(q!==2)L.push(["info","你選的付息方式不是半年一次。為了和美國公債比較，殖利率已經從 "+n(yw*100,2)+"% 換算成半年付息的算法 "+n(yb*100,2)+"%。同類債的殖利率也要用同樣的算法。"]);
if(v.ca>=1)L.push(["warn","可提前贖回的債，不能直接和不可贖回的債比。這裡只看最早的贖回日，沒有計算贖回權本身的價值，結果只能當參考。"]);
if(!inn&&Math.abs(dp)<v.ba)L.push(["warn","差距 "+n(Math.abs(dp),2)+" 元，比買賣價差 "+n(v.ba,2)+" 元還小。就算判斷正確，一買一賣之後也賺不到。"]);
L.push(ps.length>=3?["ok","用了 "+ps.length+" 檔同類債。"]:["warn","只有 "+ps.length+" 檔同類債。至少三檔，才看得出哪一檔是例外。"]);
if(W<f.lo-.5||W>f.hi+.5)L.push(["warn","你的債是 "+n(W,1)+" 年，不在同類債的年期範圍內。這裡直接沿用最近一檔的利差，可能不準，請再找一檔年期更接近的。"]);
if(f.sd>25)L.push(["warn","同類債彼此差很多（約 "+n(f.sd,0)+" 個基點）。它們可能不是真正的同類，請檢查評等、順位與產業。"]);
if(sp<0)L.push(["warn","它的殖利率比公債還低。請檢查價格是不是含應計利息、年期對不對，或是有免稅、可轉換等特別條款。"]);
if(sp>=600&&sp<1000&&v.P<60)L.push(["warn","利差很大，市場可能在擔心違約。這時不該用殖利率比較，要改看「違約後能拿回幾成」。"]);
if(v.al||v.as)L.push(["info","你自己加了 "+sg(v.al+v.as,0)+" 個基點的調整。這是你的判斷，請寫下理由。"]);
o.tb.innerHTML=lines(L)}
rows();ch.pick(0);draw();onResize(box,draw)};
window.bondFactors=M;document.querySelectorAll(".tool[data-ftool]").forEach(function(e){var w=document.createElement("div");e.insertBefore(w,e.firstChild);M[e.dataset.ftool](w)});
})();
