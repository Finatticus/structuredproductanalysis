(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=n=>Number(n).toLocaleString('en-US');
const T=window.THEME, WD='一二三四五六日';
const TYPES=[['鮨','壽司'],['割','割烹懷石'],['天','天婦羅'],['串','串燒'],['鐵','鐵板燒'],['排','牛排'],['燒','燒肉'],['鍋','火鍋'],['法','法國料理'],['義','義大利料理'],['歐','歐陸料理'],['創','創新料理'],['台','台菜'],['粵','粵菜'],['中','其他中菜'],['海','海鮮'],['蔬','蔬食'],['異','各國料理'],['甜','甜點套餐']];
const MARK=Object.fromEntries(TYPES.map(([m,n])=>[n,m]));
const PRICES=[['0','1,000 元以下',0,1000],['1','1,000–1,500 元',1000,1500],['2','1,500–3,000 元',1500,3000],['3','3,000–5,000 元',3000,5000],['4','5,000–8,000 元',5000,8000],['5','8,000 元以上',8000,1e9]];
const MEALS={noon:'午餐',night:'晚餐',late:'晚上十點後'};
const MICH=[['3','三星'],['2','二星'],['1','一星'],['sel','入選'],['bib','必比登'],['green','綠星'],['ex','曾獲星'],['was','曾入選']];
const FORMS=['無菜單','套餐','板前','可單點'];
const BOOKS=[['web','可線上訂位'],['tel','可電話訂位'],['room','有包廂'],['wine','有搭餐酒'],['na','有無酒精搭配']];
const GROUPS={dist:'行政區',type:'料理',price:'價位',none:'不分組'}, SORTS={mich:'米其林',low:'價格低',high:'價格高',name:'店名'};
let DUP=new Set(), ALL=[], ABOUT='', PACK={}, RAILS={}, CITY=null, DATA=[], GEO=null, BYID={}, MAP=null, lastFocus=null;
let saved=new Set(); try{saved=new Set(JSON.parse(localStorage.getItem('seat.saved')||'[]'))}catch(e){}

/* ---------- 狀態與網址 ---------- */
const ARR=['c','d','t','p','m','f','b'], blank=()=>({v:'',c:['taipei'],d:[],t:[],p:[],m:[],f:[],b:[],st:'',day:'',meal:'',q:'',g:'dist',s:'mich',r:''});
let S=blank();
function parse(){
  let h=location.hash.replace(/^#\/?/,''); try{h=decodeURI(h)}catch(e){}
  const i=h.indexOf('?'), s=blank(); s.v=i<0?h:h.slice(0,i);
  const u=new URLSearchParams(i<0?'':h.slice(i+1));
  for(const k in s) if(k!=='v'&&u.has(k)) s[k]=ARR.includes(k)?u.get(k).split('.').filter(Boolean):u.get(k);
  /* 不認得的條件值直接略過 */
  s.c=ALL.filter(c=>c.ready&&s.c.includes(c.id)).map(c=>c.id); if(!s.c.length) s.c=['taipei'];
  const has=(a,i=0)=>x=>a.some(y=>y[i]===x);
  s.t=s.t.filter(has(TYPES,1)); s.p=s.p.filter(has(PRICES)); s.m=s.m.filter(has(MICH)); s.b=s.b.filter(has(BOOKS)); s.f=s.f.filter(x=>FORMS.includes(x));
  if(!/^([0-6]|today)$/.test(s.day)) s.day=''; if(!MEALS[s.meal]) s.meal='';
  if(!GROUPS[s.g]) s.g='dist'; if(!SORTS[s.s]) s.s='mich';
  if(!['','list','map','saved','settings','about'].includes(s.v)) s.v='';
  return s;
}
function link(o){
  const s=Object.assign({},S,o), b=blank(), u=[];
  for(const k in b) if(k!=='v'){const y=z=>ARR.includes(k)?z.join('.'):z, x=y(s[k]); if(x&&x!==y(b[k])) u.push(k+'='+encodeURIComponent(x));}
  return '#/'+s.v+(u.length?'?'+u.join('&'):'');
}
function go(o,rep){const h=link(o); if(rep){history.replaceState(null,'',h);route();} else if(h!==location.hash) location.hash=h; else route();}

/* ---------- 篩選 ---------- */
const mins=t=>{const [h,m]=t.split(':');return +h*60+ +m};
const span=x=>{const a=mins(x[0]);let b=mins(x[1]);if(b<=a)b+=1440;return[a,b]};
const isLunch=x=>{const[a,b]=span(x);return a<840&&b>720}, isDin=x=>{const[a,b]=span(x);return a<1260&&b>=1140||a>=1020&&a<1320}, isLate=x=>{const[,b]=span(x);return b>1350};
const today=()=>(new Date().getDay()+6)%7;
const dayIx=d=>d==='today'?today():d===''?-1:+d;
function opens(r,day,meal){
  if(!r.h) return false;
  const f=meal==='noon'?isLunch:meal==='night'?isDin:meal==='late'?isLate:()=>true, i=dayIx(day);
  return (i<0?r.h:[r.h[i]]).some(d=>d.some(f));
}
const priceOf=(r,meal)=>meal==='noon'?r.pl:(r.pd||r.pl);
function pass(r,s,skip){
  if(skip!=='d'){ if(s.d.length&&!s.d.includes(r.d)) return false; if(s.st&&!r.near.some(x=>x[0]===s.st&&x[2]<=1000)) return false; }
  if(skip!=='t'&&s.t.length&&!s.t.includes(r.t)) return false;
  if(skip!=='p'&&s.p.length){const p=priceOf(r,s.meal); if(!p||!s.p.some(k=>{const q=PRICES.find(x=>x[0]===k);return q&&p[0]>=q[2]&&p[0]<q[3]})) return false;}
  if(skip!=='w'&&(s.day!==''||s.meal)&&!opens(r,s.day,s.meal)) return false;
  if(skip!=='m'&&s.m.length&&!s.m.some(k=>isM(r,k))) return false;
  if(s.f.length&&!s.f.every(k=>r.form.includes(k))) return false;
  if(s.b.length&&!s.b.every(k=>k==='web'?r.book.how.includes('線上'):k==='tel'?r.book.how.includes('電話'):k==='wine'?!!(r.dk&&r.dk.l&&r.dk.l.some(x=>x.k!=='na')):k==='na'?!!(r.dk&&r.dk.l&&r.dk.l.some(x=>x.k==='na')):r.room==='有')) return false;
  if(s.q){const q=s.q.toLowerCase().replace(/臺/g,'台');if(!q.split(/\s+/).every(w=>r._s.includes(w))) return false;}
  return true;
}
const isM=(r,k)=>k==='green'?r.gs:k==='ex'?exStar(r)>0:k==='was'?was(r):String(r.m)===k;
/* 曾獲星：過去得過星，2026 沒有星 */
const exStar=r=>r.m>0?0:Math.max(0,...Object.values(r.mh||{}).map(Number).filter(x=>x>0));
/* 曾入選：以前在名單上、2026 不在，也沒得過星 */
const was=r=>!r.m&&!exStar(r)&&Object.keys(r.mh||{}).length>0;
const rank=r=>r.m===3?0:r.m===2?1:r.m===1?2:r.m==='sel'?3:r.m==='bib'?4:5;
function sorted(a,s){
  const p=r=>(priceOf(r,s.meal)||[NaN])[0], nn=(x,y,d)=>isNaN(x)?isNaN(y)?0:1:isNaN(y)?-1:(x-y)*d;
  const c={mich:(a,b)=>rank(a)-rank(b)||nn(p(a),p(b),-1),low:(a,b)=>nn(p(a),p(b),1),high:(a,b)=>nn(p(a),p(b),-1),name:(a,b)=>a.n.localeCompare(b.n,'zh-Hant')}[s.s];
  return a.slice().sort((x,y)=>c(x,y)||x.n.localeCompare(y.n,'zh-Hant'));
}
const found=(s=S)=>DATA.filter(r=>pass(r,s));
const active=s=>ARR.some(k=>s[k].length)||s.st||s.day!==''||s.meal||s.q;

/* ---------- 篩選句 ---------- */
const short=(a,n,all,f=x=>x)=>!a.length?all:a.length<=n?a.map(f).join('、'):f(a[0])+'等 '+a.length+' 種';
function words(s){
  const w={};
  w.d=s.st?s.st.replace(/站$/,'')+'站附近':s.d.length>2?s.d.length+' 個行政區':s.d.length?s.d.map(DN).join('、'):CITY.name+'各區';
  w.c=CITY.name;
  w.t=short(s.t,2,'各種料理');
  w.p=!s.p.length?'預算不限':s.p.length===1?PRICES.find(x=>x[0]===s.p[0])[1]:s.p.length+' 個價位';
  const dn=s.day===''?'':s.day==='today'?'今天':'週'+WD[+s.day];
  w.w=dn||s.meal?(dn||'任何一天')+(s.meal?MEALS[s.meal]:'有開'):'哪天都可以';
  const o=[...s.m.map(k=>(+k>0?'米其林':'')+MICH.find(x=>x[0]===k)[1]),...s.f,...s.b.map(k=>BOOKS.find(x=>x[0]===k)[1])];
  w.o=!o.length?'其他條件':o.length<=2?o.join('、'):o.length+' 個條件';
  return w;
}
/* 首頁的條件列：整列可點，右側箭頭表示會展開選項 */
function picks(){
  const w=words(S), rows=[['c','城市',0],['d','地區',S.d.length||S.st],['t','料理',S.t.length],['p','每人預算',S.p.length],['w','日期',S.day!==''||S.meal],['o','其他',S.m.length||S.f.length||S.b.length]];
  return `<div class="picks" role="group" aria-label="篩選條件">${rows.map(([k,l,on])=>`<button class="pick${on?' on':''}" data-pop="${k}" aria-haspopup="dialog"><i>${l}</i><b>${esc(k==='o'&&!on?'不限':w[k])}</b><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M2 2l6 6 6-6"/></svg></button>`).join('')}</div>`;
}
function sentence(){
  const w=words(S), b=(k,on)=>`<button class="w${on?' on':''}" data-pop="${k}" aria-haspopup="dialog">${esc(w[k])}</button>`;
  return `<div class="say" role="group" aria-label="篩選條件"><span class="ln"><i>在</i>${b('d',S.d.length||S.st)}</span><span class="ln"><i>吃</i>${b('t',S.t.length)}</span><span class="ln"><i>每人</i>${b('p',S.p.length)}</span><span class="ln">${b('w',S.day!==''||S.meal)}</span><span class="ln">${b('o',S.m.length||S.f.length||S.b.length)}</span></div>`;
}
const cnt=(skip,mod)=>{const s=Object.assign({},S,mod);return DATA.filter(r=>pass(r,s,skip)).length};
function opt(k,v,label,on,n,mark){return `<button class="o${on?' on':''}" data-k="${k}" data-x="${esc(v)}" aria-pressed="${!!on}"${n===0&&!on?' data-zero':''}>${mark?`<b class="mk">${mark}</b>`:''}<span>${esc(label)}</span>${n==null?'':`<small>${n}</small>`}</button>`;}
/* 城市依地區排列，點地區名可一次選整區 */
const AREAS=()=>[...new Set(ALL.map(c=>c.area))], ready=a=>ALL.filter(c=>c.ready&&(!a||c.area===a)).map(c=>c.id), allOn=ids=>ids.length>0&&ids.every(i=>S.c.includes(i));
const areaBtn=(a,l)=>{const ids=ready(a);return ids.length?`<button class="o ar${allOn(ids)?' on':''}" data-area="${a}" aria-pressed="${allOn(ids)}"><span>${l}</span></button>`:`<span class="o ar soon"><span>${l}</span></span>`};
const cityOpts=()=>`<div class="ch"><h2>城市，可以選多個</h2>${areaBtn('','全部')}</div>${AREAS().map(a=>`<div class="reg">${areaBtn(a,a)}<div class="opts col3">${ALL.filter(c=>c.area===a).map(c=>c.ready?opt('c',c.id,c.name,S.c.includes(c.id),c.n):`<span class="o soon"><span>${c.name}</span><small>準備中</small></span>`).join('')}</div></div>`).join('')}`;
const cityFold=()=>`<details class="cf"${cfOpen?' open':''}><summary>城市：<b>${esc(CITY.name)}</b><span>更換</span></summary>${cityOpts()}</details>`;
let cfOpen=false;
function popBody(k){
  if(k==='c') return cityOpts();
  if(k==='d'){
    const ln=GEO.mrt, near={}; DATA.forEach(r=>r.near.forEach(x=>{if(x[2]<=1000)near[x[0]]=(near[x[0]]||0)+1}));
    return `${S.v?cityFold():''}${CITY.on.map(c=>`<h2>${CITY.on.length>1?c.name:''}行政區</h2><div class="opts col3">${PACK[c.id].geo.districts.filter(d=>DATA.some(r=>r.d===d.name)).map(d=>opt('d',d.name,d.n,S.d.includes(d.name),DATA.filter(r=>pass(r,S,'d')&&r.d===d.name).length)).join('')}</div>`).join('')}
    <h2>捷運與台鐵站，步行約 1 公里內</h2><div class="lines">${ln.map(l=>{const st=GEO.stations.filter(s=>s.lines.includes(l.id)&&near[s.name]);return st.length?`<div class="mline" style="--lc:${l.color}"><b>${l.name}</b><p>${st.map(s=>opt('st',s.name,s.name,S.st===s.name)).join('')}</p></div>`:''}).join('')}</div>`;
  }
  if(k==='t') return `<h2>料理</h2><div class="opts col3">${TYPES.map(([m,n])=>{const c=DATA.filter(r=>pass(r,S,'t')&&r.t===n).length;return DATA.some(r=>r.t===n)?opt('t',n,n,S.t.includes(n),c,m):''}).join('')}</div>`;
  if(k==='p') return `<h2>每人價格${S.meal==='noon'?'（午餐）':'（晚餐）'}</h2><div class="opts col1">${PRICES.map(p=>{const c=DATA.filter(r=>{const q=priceOf(r,S.meal);return pass(r,S,'p')&&q&&q[0]>=p[2]&&q[0]<p[3]}).length;return opt('p',p[0],p[1],S.p.includes(p[0]),c)}).join('')}</div><p class="hint">以最低套餐價或人均估算，多數餐廳另加一成服務費。</p>`;
  if(k==='w') return `<h2>哪一天</h2><div class="opts days">${opt('day','today','今天',S.day==='today')}${[...WD].map((c,i)=>opt('day',String(i),c,S.day===String(i))).join('')}</div><h2>哪一餐</h2><div class="opts col3">${Object.entries(MEALS).map(([a,b])=>opt('meal',a,b,S.meal===a)).join('')}</div><p class="hint">依平日固定營業時間判斷，國定假日與臨時公休請看店家公告。</p>`;
  if(k==='o') return `<h2>米其林</h2><div class="opts col3">${MICH.map(([a,b])=>{const c=DATA.filter(r=>pass(r,S,'m')&&isM(r,a)).length;return DATA.some(r=>isM(r,a))?opt('m',a,b,S.m.includes(a),c):''}).join('')}</div><h2>用餐形式</h2><div class="opts col2">${FORMS.map(f=>opt('f',f,f,S.f.includes(f),cnt('',{f:[...new Set([...S.f,f])]}))).join('')}</div><h2>訂位、空間與酒水</h2><div class="opts col2">${BOOKS.map(([a,b])=>opt('b',a,b,S.b.includes(a),cnt('',{b:[...new Set([...S.b,a])]}))).join('')}</div>`;
  if(k==='g') return `<h2>分組</h2><div class="opts col2">${Object.entries(GROUPS).map(([a,b])=>opt('g',a,b,S.g===a)).join('')}</div>`;
  if(k==='s') return `<h2>排列</h2><div class="opts col2">${Object.entries(SORTS).map(([a,b])=>opt('s',a,b,S.s===a)).join('')}</div>`;
  return '';
}
const pop=$('#pop'); let popK='';
function openPop(k,btn){
  popK=k; cfOpen=false; drawPop(); pop.hidden=false; pop.setAttribute('role','dialog'); pop.setAttribute('aria-label','選擇條件');
  placePop(btn); const f=$('button.o',pop); f&&f.focus({preventScroll:true});
}
function placePop(btn){
  if(innerWidth<720){pop.style.cssText='';return;}
  const r=btn.getBoundingClientRect(), w=pop.offsetWidth, h=pop.offsetHeight;
  let y=r.bottom+10; if(y+h>innerHeight-12) y=Math.max(12,innerHeight-h-12);
  let x=Math.min(r.left,innerWidth-w-16); if(y<r.bottom&&r.right+14+w<innerWidth) x=r.right+14;
  pop.style.left=Math.max(12,x)+'px'; pop.style.top=y+'px';
}
function drawPop(){
  const n=found().length, has={d:S.d.length||S.st,t:S.t.length,p:S.p.length,w:S.day!==''||S.meal,o:S.m.length||S.f.length||S.b.length}[popK];
  pop.innerHTML=`<div class="pb">${popBody(popK)}</div><div class="pf">${has?'<button class="lk" data-clear>清除這項</button>':'<span></span>'}<button class="go" data-close>${S.v?`看 ${n} 間`:`選好了，${n} 間符合`}</button></div>`;
}
function closePop(back){ if(pop.hidden) return; pop.hidden=true; if(back){const b=$(`[data-pop="${popK}"]`);b&&b.focus();} }
pop.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  if('close' in b.dataset) return closePop(true);
  const o={}; cfOpen=!!$('.cf[open]',pop);
  if('area' in b.dataset){
    /* 再點一次取消；全部取消時留下該區第一個城市 */
    const ids=ready(b.dataset.area), on=allOn(ids), rest=S.c.filter(i=>!ids.includes(i));
    o.c=on?(rest.length?rest:[ids[0]]):ready('').filter(i=>S.c.includes(i)||ids.includes(i)); o.d=[]; o.st='';
  }
  else if('clear' in b.dataset) Object.assign(o,{d:{d:[],st:''},t:{t:[]},p:{p:[]},w:{day:'',meal:''},o:{m:[],f:[],b:[]}}[popK]);
  else{
    const k=b.dataset.k,x=b.dataset.x;
    if(ARR.includes(k)) o[k]=S[k].includes(x)?S[k].filter(y=>y!==x):[...S[k],x]; else o[k]=S[k]===x&&k!=='g'&&k!=='s'?'':x;
    if(k==='d') o.st=''; if(k==='st') o.d=[];
    if(k==='c'){ if(!o.c.length) return; o.d=[]; o.st=''; }
  }
  const top=$('.pb',pop).scrollTop, id=b.dataset.k+'|'+b.dataset.x+'|'+b.dataset.area;
  go(o,true);
  if(b.dataset.k==='g'||b.dataset.k==='s') return closePop(true);
  drawPop(); $('.pb',pop).scrollTop=top; const nb=$$('button.o',pop).find(y=>y.dataset.k+'|'+y.dataset.x+'|'+y.dataset.area===id); nb&&nb.focus({preventScroll:true});
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-pop]'); if(b){e.preventDefault(); if(!pop.hidden&&popK===b.dataset.pop) closePop(); else openPop(b.dataset.pop,b); return;}
  if(!pop.hidden&&!pop.contains(e.target)&&document.contains(e.target)) closePop();
  const sv=e.target.closest('[data-save]'); if(sv){e.preventDefault();toggleSave(sv.dataset.save);return;}
  const op=e.target.closest('[data-r]'); if(op){e.preventDefault(); lastFocus=op.dataset.r; go({r:op.dataset.r});}
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ if(!pop.hidden) closePop(true); else if(S.r) closeSheet(); } });
function toggleSave(id){ saved.has(id)?saved.delete(id):saved.add(id); try{localStorage.setItem('seat.saved',JSON.stringify([...saved]))}catch(e){} savedCount(); $$(`[data-save="${id}"]`).forEach(b=>{b.setAttribute('aria-pressed',saved.has(id));if(b.dataset.txt!=null)b.textContent=saved.has(id)?'已收藏':'收藏'}); if(S.v==='saved'){prevKey=null;route();} }
function savedCount(){const n=[...saved].filter(i=>BYID[i]).length;$('#savedn').textContent=n||'';}

/* ---------- 共用片段 ---------- */
const star='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 .8c1.700 0 2.900 1.500 2.700 3.400-.1.900-.4 1.500-.8 2.100.6-.4 1.100-.9 1.900-1.200 1.800-.8 3.600-.2 4.400 1.200.9 1.500.2 3.300-1.500 4.100-.8.400-1.500.4-2.200.4.700.1 1.400.1 2.200.5 1.700.8 2.400 2.600 1.500 4.100-.8 1.400-2.600 2-4.400 1.200-.8-.4-1.300-.8-1.900-1.300.4.700.7 1.300.8 2.200.2 1.900-1 3.400-2.700 3.400s-2.900-1.500-2.700-3.400c.1-.9.4-1.500.8-2.200-.6.500-1.100.9-1.900 1.300-1.800.8-3.600.2-4.400-1.200-.9-1.500-.2-3.300 1.500-4.100.8-.4 1.500-.4 2.200-.5-.7 0-1.400 0-2.200-.4C1.600 9.600.9 7.800 1.800 6.300c.8-1.400 2.600-2 4.400-1.200.8.300 1.300.8 1.900 1.200-.4-.6-.7-1.200-.8-2.100C7.100 2.300 8.300.8 10 .8z"/></svg>';
/* wt：狀態短標，例如搬遷中、即將歇業 */
const mich=r=>(r.wt?`<span class="tag wt">${esc(r.wt)}</span>`:'')+(r.m>0?`<span class="st" role="img" aria-label="米其林 ${r.m} 星">${star.repeat(r.m)}</span>`:r.m==='sel'?'<span class="tag">米其林入選</span>':r.m==='bib'?'<span class="tag">必比登</span>':'')+(exStar(r)?`<span class="tag">曾獲${'一二三'[exStar(r)-1]}星</span>`:was(r)?'<span class="tag">曾入選米其林</span>':'');
const green=r=>r.gs?'<span class="tag gs">綠星</span>':'';
const rng=p=>!p?'':p[1]&&p[1]!==p[0]?nf(p[0])+'–'+nf(p[1]):nf(p[0]);
const week=r=>r.h?`<span class="wk" role="img" aria-label="營業日：${r.h.map((d,i)=>d.length?'週'+WD[i]:'').filter(Boolean).join('、')}">${r.h.map((d,i)=>`<i class="${d.length?'':'x'}${i===today()?' now':''}">${WD[i]}</i>`).join('')}</span>`:'<span class="wk na">營業日未確認</span>';
/* 價格資料是 2024 年以前的，直接標出年份 */
const old=r=>{const y=(String(r.pas).match(/20\d\d/)||[])[0];return y&&+y<2025?'（'+y+' 年價）':''};
const walk=m=>Math.max(1,Math.round(m*1.3/80));
const dots=ls=>ls.map(l=>{const x=GEO.mrt.find(y=>y.id===l);return x?`<i class="ld" style="background:${x.color}"></i>`:''}).join('');
const lineOf=n=>(GEO.stations.find(s=>s.name===n)||{lines:[]}).lines;
/* 1.5 公里內寫步行時間，更遠的寫直線距離 */
const far=x=>x[2]>1500, away=x=>far(x)?`直線約 ${(x[2]/1000).toFixed(x[2]<9950?1:0)} 公里`:`步行約 ${walk(x[2])} 分`;
const nearT=r=>r.near[0]?`<span class="mrt">${dots(lineOf(r.near[0][0]))}${esc(r.near[0][0])} ${away(r.near[0])}</span>`:'';
/* 名單上的評分：標明來源，今年以前的加註年份 */
function rate(r){
  const v=r.rev; if(!v.g) return '<span class="rt no"><small>評分</small>沒有分數</span>';
  const y=(v.asof||'').slice(0,4), when=/^\d{4}$/.test(y)?(y<CITY.on[0].checked.slice(0,4)?`（${y} 年）`:''):'（日期不明）';
  return `<span class="rt"><small>${esc(v.by||'Google')}${when}</small><b>${(+v.g).toFixed(1)}</b>${v.n?`<i>${nf(v.n)} 則</i>`:''}</span>`;
}
function row(r){
  const p=priceOf(r,S.meal);
  return `<li class="row"><a href="${link({r:r.id})}" data-r="${r.id}"><b class="mk" aria-hidden="true">${MARK[r.t]}</b><span class="nm"><strong>${esc(r.n)}</strong>${mich(r)}${green(r)}<em>${esc(r.one)}</em></span><span class="mt"><span>${esc(r.cu)}</span>${nearT(r)}</span>${week(r)}${rate(r)}<span class="pr">${p?`<small>${S.meal==='noon'&&r.pl?'午餐':r.pd?'晚餐':'午餐'}${old(r)}</small>${rng(p)}`:'<small>價格未確認</small>'}</span></a><button class="sv" data-save="${r.id}" aria-pressed="${saved.has(r.id)}" aria-label="收藏 ${esc(r.n)}"><svg viewBox="0 0 20 24"><path d="M3 2h14v19l-7-5-7 5z"/></svg></button></li>`;
}

/* ---------- 示意地圖 ---------- */
const K=Math.cos(25.05*Math.PI/180), px=(a,b)=>[(b-121.45)*K*10000,(25.22-a)*10000];
const pathD=(pts,z)=>pts.map((p,i)=>{const q=px(p[0],p[1]);return(i?'L':'M')+q[0].toFixed(0)+' '+q[1].toFixed(0)}).join('')+(z?'Z':'');
function silhouette(name){
  const d=GEO.districts.find(x=>x.name===name); if(!d) return '';
  const P=d.rings[0].map(p=>px(p[0],p[1])), xs=P.map(p=>p[0]), ys=P.map(p=>p[1]), x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  return `<svg class="sil" viewBox="${x-10} ${y-10} ${w+20} ${h+20}" aria-hidden="true"><path d="${d.rings.map(r=>pathD(r,1)).join('')}"/>${DATA.filter(r=>r.d===name&&r.ll).map(r=>{const q=px(...r.ll);return `<circle cx="${q[0].toFixed(0)}" cy="${q[1].toFixed(0)}" r="${Math.max(w,h)/55}"/>`}).join('')}</svg>`;
}
const LAB={'北投區':[25.117,121.505],'士林區':[25.105,121.548],'內湖區':[25.085,121.597],'文山區':[24.989,121.567],'南港區':[25.036,121.617],'中山區':[25.0735,121.5415],'大同區':[25.0645,121.5115],'松山區':[25.0585,121.5585],'信義區':[25.0285,121.5725],'大安區':[25.0245,121.5445],'中正區':[25.0285,121.5185],'萬華區':[25.0265,121.4985]};
function artMap(){
  const only=S.c.join()==='taipei'; let vb='60 700 1540 1840', k=1;
  const many=CITY.on.length>1&&!CITY.on.every(c=>c.rail===CITY.on[0].rail), whole=CITY.on.length>3;
  if(!only){
    /* 有 art 範圍的城市只畫主要地帶，深山與外島不佔版面 */
    const P=CITY.on.flatMap(c=>c.art?[px(c.art[0],c.art[1]),px(c.art[2],c.art[3])]:PACK[c.id].geo.districts.flatMap(d=>d.rings.flatMap(r=>r.map(p=>px(p[0],p[1]))))), xs=P.map(p=>p[0]), ys=P.map(p=>p[1]), x=Math.min(...xs), y=Math.min(...ys), w=Math.max(...xs)-x, h=Math.max(...ys)-y;
    vb=[x-60,y-60,w+120+(whole?h*.22:0),h+120].map(Math.round).join(' '); k=Math.max(w/1540,h/1840)*.8;
  }
  return `<svg class="art${only?'':' wide'}${!many&&CITY.on.some(c=>c.art)?' crop':''}" style="--k:${k.toFixed(2)}" viewBox="${vb}" role="group" aria-label="${CITY.name}行政區地圖，可點選行政區">
  <g class="ar">${GEO.around.map(d=>`<path d="${d.rings.map(r=>pathD(r,1)).join('')}"/>`).join('')}</g>
  <g class="di${whole?' ct':''}">${whole?CITY.on.map(c=>`<path class="s${c.sh}" data-ct="${c.id}" tabindex="0" role="button" aria-label="只看${c.name}" d="${PACK[c.id].geo.districts.map(d=>d.rings.map(r=>pathD(r,1)).join('')).join('')}"/>`).join(''):GEO.districts.map((d,i)=>`<path class="s${i%2}" data-d="${d.name}" tabindex="0" role="button" aria-label="${DN(d.name)}" d="${d.rings.map(r=>pathD(r,1)).join('')}"/>`).join('')}</g>
  <g class="pk">${GEO.parks.map(r=>`<path d="${pathD(r,1)}"/>`).join('')}</g>
  <g class="wa">${GEO.water.map(r=>`<path d="${pathD(r,1)}"/>`).join('')}</g>
  <g class="rd">${(whole?[]:['a','b']).map(k=>`<path class="r${k}" d="${GEO.roads[k].map(r=>pathD(r)).join('')}"/>`).join('')}</g>
  <g class="mr">${GEO.mrt.map(l=>`<path style="stroke:${l.color}" d="${l.path.map(r=>pathD(r)).join('')}"/>`).join('')}${GEO.stations.map(s=>{const q=px(...s.p);return `<circle cx="${q[0].toFixed(0)}" cy="${q[1].toFixed(0)}" r="${s.lines.filter(x=>x!=='R2'&&x!=='G2').length>1?6.500*k*.8:4*k*.8}"/>`}).join('')}</g>
  <g class="lb">${many?CITY.on.map(c=>{const D=PACK[c.id].geo.districts,q=px(...(c.at||D[0].c));return `<text class="sm" x="${q[0].toFixed(0)}" y="${q[1].toFixed(0)}" data-l="${c.id}">${c.name}</text>`}).join(''):GEO.districts.map(d=>{const q=px(...(d.cn==='台北'&&LAB[d.n]||d.at||d.c));const t=d.n.length>2?d.n.slice(0,-1):d.n; return `<text class="${only?'':small(d,k,t)?'xs':'sm'}" x="${q[0].toFixed(0)}" y="${q[1].toFixed(0)}" data-l="${d.name}">${t}</text>`}).join('')}</g>
  <g class="dt">${DATA.filter(r=>r.ll).map(r=>{const q=px(...r.ll);return `<circle data-r="${r.id}" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${((r.m>0?10+r.m*2.500:8)*(only?1:k*.72)).toFixed(1)}"><title>${esc(r.n)}</title></circle>`}).join('')}</g></svg>`;
}
const SMALL=new Set('板橋區 三重區 中和區 永和區 新莊區 蘆洲區 泰山區 五股區 土城區 樹林區 鶯歌區 深坑區 中正區 大同區 中山區 松山區 大安區 萬華區 信義區 南港區'.split(' '));
/* 行政區太小放不下字時用小字 */
function small(d,k,t){ if(d.cn==='台北'||d.cn==='新北') return SMALL.has(d.n); const P=d.rings[0].map(p=>px(p[0],p[1])),xs=P.map(p=>p[0]),ys=P.map(p=>p[1]); return Math.min(Math.max(...xs)-Math.min(...xs),(Math.max(...ys)-Math.min(...ys))*1.6)<50*k*t.length*1.25; }
function readout(name,list,title){
  const a=list||DATA.filter(r=>pass(r,S,name?'d':'')&&(!name||r.d===name)), c={}; a.forEach(r=>c[r.t]=(c[r.t]||0)+1);
  const top=Object.entries(c).sort((x,y)=>y[1]-x[1]).slice(0,5), stars=a.filter(r=>r.m>0).length;
  return `<b>${esc(title?title:name?DN(name):S.st?S.st+'附近':S.d.length?S.d.map(DN).join('、'):CITY.name)}</b><span>${a.length} 間${stars?`，米其林星級 ${stars} 間`:''}</span><span class="tp">${top.map(([t,n])=>`<i><b class="mk">${MARK[t]}</b>${n}</i>`).join('')}</span>`;
}
function home(m){
  if(!$('.home',m)||$('.home',m).dataset.c!==S.c.join()){
    m.innerHTML=`<section class="home" data-c="${S.c.join()}"><div class="hl"><h1 class="ask"><span class="vh">${CITY.name}高級餐廳：</span>選好條件，再按查詢</h1><div id="say"></div><div class="act" id="act"></div></div><div class="hr">${artMap()}<div class="read" id="read" aria-live="polite"></div></div></section>`;
    const art=$('.art',m), read=$('#read',m);
    art.addEventListener('pointerover',e=>{const d=e.target.dataset.d, ct=e.target.dataset.ct; if(ct){read.innerHTML=readout('',DATA.filter(r=>r.c===ct&&pass(r,S,'')),PACK[ct].city.name);$$('[data-l]',art).forEach(t=>t.classList.toggle('hv',t.dataset.l===ct));} else if(d){read.innerHTML=readout(d);$$('[data-l]',art).forEach(t=>t.classList.toggle('hv',t.dataset.l===d));} else if(e.target.dataset.r){const r=BYID[e.target.dataset.r];read.innerHTML=`<b>${esc(r.n)}</b><span>${esc(r.cu)}${r.pd?`，晚餐 ${rng(r.pd)} 元`:''}</span>`;}});
    art.addEventListener('pointerleave',()=>{read.innerHTML=readout();$$('.hv',art).forEach(t=>t.classList.remove('hv'))});
    const pick=d=>go({d:S.d.includes(d)?S.d.filter(x=>x!==d):[...S.d,d],st:''},true);
    const only1=c=>go({c:[c],d:[],st:''}); /* 看多個城市時，點地圖就只看那個城市 */
    art.addEventListener('click',e=>{if(e.target.dataset.d) pick(e.target.dataset.d); else if(e.target.dataset.ct) only1(e.target.dataset.ct)});
    art.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&(e.target.dataset.d||e.target.dataset.ct)){e.preventDefault();e.target.dataset.d?pick(e.target.dataset.d):only1(e.target.dataset.ct)}});
  }
  const a=new Set(found().map(r=>r.id));
  $('#say',m).innerHTML=picks();
  $('#act',m).innerHTML=`<a class="cta" href="${link({v:'list'})}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l7 7"/></svg>查詢<small>${a.size} 間</small></a><a class="lk" href="${link({v:'map'})}">用地圖查詢</a>${active(S)?'<button class="lk" data-reset>清除條件</button>':''}`;
  $$('.dt circle',m).forEach(c=>c.classList.toggle('off',!a.has(c.dataset.r)));
  $$('.di path',m).forEach(p=>{const on=S.d.includes(p.dataset.d);p.classList.toggle('on',on);p.classList.toggle('dim',S.d.length>0&&!on);p.setAttribute('aria-pressed',on)});
  $$('[data-l]',m).forEach(t=>t.classList.toggle('on',S.d.includes(t.dataset.l)));
  $('#read',m).innerHTML=readout();
}
document.addEventListener('click',e=>{if(e.target.closest('[data-reset]')){const v=S.v;$('#q').value='';go(Object.assign(blank(),{v,c:S.c,g:S.g,s:S.s}),true);}});

/* ---------- 名單 ---------- */
function groups(a){
  if(S.g==='none') return [['',a]];
  const o=S.g==='dist'?GEO.districts.map(d=>[d.name,r=>r.d===d.name]):S.g==='type'?TYPES.map(([,n])=>[n,r=>r.t===n]):[...PRICES.map(p=>[p[1],r=>{const q=priceOf(r,S.meal);return q&&q[0]>=p[2]&&q[0]<p[3]}]),['價格未確認',r=>!priceOf(r,S.meal)]];
  return o.map(([n,f])=>[n,a.filter(f)]).filter(x=>x[1].length);
}
function list(m,only){
  const a=sorted(only?DATA.filter(r=>saved.has(r.id)):found(),S), g=only?[['',a]]:groups(a), hid=(S.day!==''||S.meal)?DATA.filter(r=>!r.h&&pass(r,S,'w')).length:0;
  const head=only?`<div class="bar"><h1>收藏</h1><p>${a.length?a.length+' 間，只存在這台裝置的瀏覽器。':''}</p></div>`:`<div class="bar" id="bar">${sentence()}<div class="ctl"><span class="n">${a.length} 間</span><button class="lk" data-pop="g">依${GROUPS[S.g]}</button><button class="lk" data-pop="s">${SORTS[S.s]}在前</button><a class="lk" href="${link({v:'map'})}">看地圖</a>${active(S)?'<button class="lk" data-reset>清除條件</button>':''}</div></div>`;
  m.innerHTML=`<h1 class="vh">${only?'':'餐廳名單'}</h1>${head}<div class="led g-${S.g}">${a.length?g.map(([n,x],i)=>`<section class="grp"${n?` aria-label="${esc(S.g==='dist'?DN(n):n)}"`:''}>${n?`<h2 class="sign c${i%3}"><span>${S.g==='type'?`<b>${MARK[n]}</b>`:''}${esc(S.g==='dist'?x[0].dn:n)}</span><small>${CITY.on.length>1&&S.g==='dist'?CN(x[0])+' ':''}${x.length} 間</small></h2>`:''}<div class="gb">${S.g==='dist'?silhouette(n):''}<ol>${x.map(row).join('')}</ol></div></section>`).join(''):only?'<div class="empty"><p>還沒有收藏。在名單或餐廳頁按書籤圖示，就會出現在這裡。</p><a class="cta" href="#/list">看名單</a></div>':'<div class="empty"><p>沒有符合所有條件的餐廳，試著放寬其中一項。</p><button class="cta" data-reset>清除條件</button></div>'}</div>${hid?`<p class="foot">另有 ${hid} 間查不到固定營業時間，沒有列入。</p>`:''}${only?'':foot()}`;
}
const foot=()=>`<p class="foot">資料查核：${esc(CITY.checked)}。Google 與愛食記的評分算法不同，不要直接比高低。價格、營業時間會變動，訂位前請以店家公告為準。<a href="#/about">收錄標準與資料來源</a></p>`;

/* ---------- 地圖 ---------- */
const svgPin=r=>`<b class="mk${r.m>0?' s':''}">${MARK[r.t]}</b>`;
function makeMap(el,opt={}){
  const mp=L.map(el,Object.assign({zoomControl:false,minZoom:7,maxZoom:19,zoomSnap:.5,attributionControl:true,maxBounds:L.latLngBounds(GEO.districts.flatMap(d=>d.rings.flat())).pad(.25)},opt));
  mp.attributionControl.setPrefix(false);
  L.control.zoom({position:'bottomright',zoomInTitle:'放大',zoomOutTitle:'縮小'}).addTo(mp);
  const pane=(n,z)=>{mp.createPane(n).style.zIndex=z;return n};
  const gr=mp.createPane('ground'); gr.style.zIndex=150; gr.innerHTML='<div class="gr"></div>';
  pane('dist',250);pane('mask',300);pane('rail',350);pane('sta',420);
  if(T.set.tiles==='on') L.tileLayer('https://wmts.nlsc.gov.tw/wmts/EMAP01/default/GoogleMapsCompatible/{z}/{y}/{x}',{maxZoom:19,attribution:'街道圖：<a href="https://maps.nlsc.gov.tw/">國土測繪中心</a>'}).addTo(mp);
  const vec=L.layerGroup().addTo(mp);
  L.polyline([],{attribution:'捷運、區界：© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(vec);
  if(T.set.tiles!=='on'){ GEO.water.forEach(r=>L.polygon(r,{pane:'dist',className:'mwa',interactive:false}).addTo(vec)); ['c','b','a'].forEach(k=>GEO.roads[k].forEach(r=>L.polyline(r,{pane:'dist',className:'mrd r'+k,interactive:false}).addTo(vec))); }
  GEO.districts.forEach(d=>L.polygon(d.rings,{pane:'dist',className:'mdi',interactive:false}).addTo(vec));
  const rail=L.layerGroup().addTo(mp);
  GEO.mrt.forEach(l=>{L.polyline(l.path,{pane:'rail',className:'mrc',interactive:false}).addTo(rail);});
  GEO.mrt.forEach(l=>{L.polyline(l.path,{pane:'rail',color:l.color,weight:4,opacity:1,interactive:false}).addTo(rail);});
  GEO.stations.forEach(s=>{L.marker(s.p,{pane:'sta',icon:L.divIcon({className:'sta'+(lineOf(s.name).length>1?' hub':''),html:`<i></i><span>${esc(s.name)}</span>`,iconSize:[0,0]}),interactive:false,keyboard:false}).addTo(rail);
    s.exits.forEach(x=>x[0]&&L.marker([x[1],x[2]],{pane:'sta',icon:L.divIcon({className:'ext',html:`<i>${esc(x[0].replace(/^出口/,''))}</i>`,iconSize:[0,0]}),interactive:false,keyboard:false}).addTo(rail));});
  const z=()=>{const c=mp.getZoom();el.dataset.z=c>=16.5?'x':c>=14?'l':c>=12.5?'m':'s'}; mp.on('zoomend',z);
  mp._rail=rail; mp._z=z; return mp;
}
/* 同一棟樓的餐廳排成一圈，避免圖釘疊在一起 */
function spread(a){const g={};a.forEach(r=>{const k=r.ll.map(x=>x.toFixed(4)).join();(g[k]=g[k]||[]).push(r)});const o={};Object.values(g).forEach(x=>x.forEach((r,i)=>{const n=x.length;o[r.id]=n<2?[0,0]:[Math.round(Math.cos(i/n*6.283-1.57)*(n>5?30:19)),Math.round(Math.sin(i/n*6.283-1.57)*(n>5?30:19))]}));return o;}
function route2(mp,r,grp){
  grp.clearLayers();
  r.near.slice(0,2).filter(x=>!far(x)).forEach(x=>{const s=GEO.stations.find(y=>y.name===x[0]);if(!s)return;const e=s.exits.find(y=>y[0]===x[1]&&x[1]);const p=e?[e[1],e[2]]:s.p;L.polyline([p,r.ll],{pane:'rail',className:'way',interactive:false}).addTo(grp);});
}
function mapView(m){
  const a=found().filter(r=>r.ll);
  if(MAP&&MAP._c!==S.c.join()){MAP.remove();MAP=null;m.innerHTML='';}
  if(!$('#map',m)){
    m.innerHTML=`<section class="mv"><div class="rail" id="rail"><div class="rh" id="rh"></div><ol id="rl"></ol></div><div id="map" aria-label="餐廳地圖"></div></section>`;
    MAP=makeMap($('#map')); MAP._pins=L.layerGroup().addTo(MAP); MAP._mask=L.layerGroup().addTo(MAP); MAP._way=L.layerGroup().addTo(MAP); MAP._key=null; MAP._c=S.c.join();
    MAP.setView([25.055,121.545],12); MAP._z();
    MAP.on('moveend',()=>railList());
  }
  const key=link({r:'',g:'dist',s:'mich'});
  $('#rh').innerHTML=sentence()+`<div class="ctl"><span class="n" id="rn"></span><a class="lk" href="${link({v:'list'})}">看名單</a><button class="lk" data-mrt aria-pressed="${MAP.hasLayer(MAP._rail)}">捷運</button>${active(S)?'<button class="lk" data-reset>清除條件</button>':''}</div>`;
  if(MAP._key!==key){
    MAP._key=key; MAP._pins.clearLayers(); MAP._mask.clearLayers(); MAP._way.clearLayers(); MAP._m={};
    const off=spread(a);
    a.slice().sort((x,y)=>rank(y)-rank(x)).forEach(r=>{const o=off[r.id];const k=L.marker(r.ll,{icon:L.divIcon({className:'pin'+(r.m>0?' star':''),html:`<span style="--ox:${o[0]}px;--oy:${o[1]}px">${svgPin(r)}<em>${esc(r.n)}</em></span>`,iconSize:[0,0]}),title:r.n,alt:r.n,riseOnHover:true,zIndexOffset:r.m>0?500:0});k.on('click',()=>{lastFocus=r.id;go({r:r.id})});k.on('mouseover',()=>hot(r.id,1));k.on('mouseout',()=>hot(r.id,0));k.addTo(MAP._pins);MAP._m[r.id]=k;});
    let b;
    if(S.d.length){const w=[[21.5,119],[26,119],[26,123],[21.5,123]],sel=GEO.districts.filter(d=>S.d.includes(d.name));L.polygon([w,...sel.flatMap(d=>d.rings)],{pane:'mask',className:'msk',interactive:false}).addTo(MAP._mask);b=L.latLngBounds((a.length?a.map(r=>r.ll):sel.flatMap(d=>d.rings[0])));}
    else if(S.st){const s=GEO.stations.find(x=>x.name===S.st);if(s){L.circle(s.p,{radius:1000,pane:'mask',className:'rad',interactive:false}).addTo(MAP._mask);b=L.latLng(s.p).toBounds(2000);}}
    else if(active(S)&&a.length) b=L.latLngBounds(a.map(r=>r.ll));
    if(b) MAP.fitBounds(b,{padding:[50,50],maxZoom:16.5,animate:false}); else if(S.c.length===1&&CITY.on[0].view){const v=CITY.on[0].view;MAP.setView([v[0],v[1]],innerWidth<720?v[2]-1:v[2],{animate:false});} else MAP.fitBounds(L.latLngBounds(a.length?a.map(r=>r.ll):GEO.districts.flatMap(d=>d.rings[0])),{padding:[40,40],animate:false});
    MAP._z(); railList();
  }
}
function railList(){
  if(!MAP||!$('#rl')) return; const b=MAP.getBounds(), a=sorted(found().filter(r=>r.ll&&b.contains(r.ll)),S);
  $('#rn').textContent='畫面內 '+a.length+' 間';
  $('#rl').innerHTML=a.map(r=>`<li><a href="${link({r:r.id})}" data-r="${r.id}" data-h="${r.id}"><b class="mk">${MARK[r.t]}</b><span><strong>${esc(r.n)}</strong>${mich(r)}<em>${esc(r.cu)}${r.near[0]&&!far(r.near[0])?'，'+esc(r.near[0][0])+'約 '+walk(r.near[0][2])+' 分':'，'+esc(r.dn)}</em></span><span class="pr">${priceOf(r,S.meal)?rng(priceOf(r,S.meal)):''}</span></a></li>`).join('')||'<li class="none">這個範圍沒有符合的餐廳，移動或縮小地圖看看。</li>';
}
function hot(id,on){const k=MAP&&MAP._m&&MAP._m[id];if(k&&k._icon)k._icon.classList.toggle('hot',!!on);const l=$(`[data-h="${CSS.escape(id)}"]`);l&&l.classList.toggle('hot',!!on);if(on&&MAP&&BYID[id])route2(MAP,BYID[id],MAP._way);else if(MAP&&MAP._way)MAP._way.clearLayers();}
document.addEventListener('pointerover',e=>{const h=e.target.closest&&e.target.closest('[data-h]');if(h&&!h.classList.contains('hot'))hot(h.dataset.h,1)});
document.addEventListener('pointerout',e=>{const h=e.target.closest&&e.target.closest('[data-h]');if(h&&!h.contains(e.relatedTarget))hot(h.dataset.h,0)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-mrt]');if(b&&MAP){const on=MAP.hasLayer(MAP._rail);on?MAP.removeLayer(MAP._rail):MAP.addLayer(MAP._rail);b.setAttribute('aria-pressed',!on);}});

/* ---------- 餐廳頁 ---------- */
let MINI=null;
function hoursChart(r){
  if(!r.h) return `<p>${esc(r.hn||'查不到固定營業時間，請直接向店家確認。')}</p>`;
  const A=660,B=1560,pc=v=>Math.max(0,Math.min(100,(v-A)/(B-A)*100));
  return `<table class="hrs"><caption class="vh">每週營業時間</caption>${r.h.map((d,i)=>`<tr class="${i===today()?'now':''}"><th scope="row">${WD[i]}</th><td class="bars" aria-hidden="true">${d.map(x=>{const[a,b]=span(x);return `<i style="left:${pc(a)}%;width:${Math.max(2,pc(b)-pc(a))}%"></i>`}).join('')}</td><td class="tx">${d.length?d.map(x=>`<span>${x.join('–')}</span>`).join('、'):'休息'}</td></tr>`).join('')}</table>${r.hn?`<p class="sm">${esc(r.hn)}</p>`:''}`;
}
function priceBar(r){
  const all=DATA.filter(x=>x.pd&&x.c===r.c).map(x=>x.pd[0]).sort((a,b)=>a-b); if(!r.pd||all.length<10) return '';
  const max=16000,x=v=>Math.min(100,Math.sqrt(v/max)*100), lo=all.filter(v=>v<r.pd[0]).length/all.length;
  return `<div class="pbar" role="img" aria-label="晚餐價格比${CN(r)}收錄餐廳中 ${Math.round(lo*100)}% 的店高"><div>${all.map(v=>`<i style="left:${x(v)}%"></i>`).join('')}<b style="left:${x(r.pd[0])}%"></b></div><p class="sm">${lo<.05?'收錄餐廳中價位最低的一群':`晚餐起價高於${CN(r)}收錄餐廳中約 ${Math.round(lo*100)}% 的店`}</p></div>`;
}
const HOW={'線上':'線上訂位','電話':'電話','LINE':'LINE','IG':'Instagram 私訊','FB':'Facebook 私訊','現場':'現場候位','Email':'Email','熟客':'熟客介紹'};
const ext=(u,t,c='')=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"${c?` class="${c}"`:''}>${t}</a>`;
function sheet(r){
  const cur=sorted(found(),S), i=cur.findIndex(x=>x.id===r.id), pv=cur[i-1], nx=i>=0?cur[i+1]:null;
  const adr=full(r)+r.a, nav=`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(r.n+' '+adr)}&travelmode=transit`, gm=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.n+' '+adr)}`;
  const f=(k,v)=>v?`<div><dt>${k}</dt><dd>${v}</dd></div>`:'';
  const cant=r.book.how.length===0, rv=r.rev||{good:[],bad:[],src:[]};
  $('#sheet').innerHTML=`<div class="sb"><button data-x class="x" aria-label="關閉">關閉</button><span>${pv?`<a href="${link({r:pv.id})}" data-r="${pv.id}" aria-label="上一間：${esc(pv.n)}">上一間</a>`:''}${nx?`<a href="${link({r:nx.id})}" data-r="${nx.id}" aria-label="下一間：${esc(nx.n)}">下一間</a>`:''}</span><button class="lk" data-save="${r.id}" data-txt aria-pressed="${saved.has(r.id)}">${saved.has(r.id)?'已收藏':'收藏'}</button></div>
  <header class="sh"><b class="wm" aria-hidden="true">${MARK[r.t]}</b><p class="kk">${esc(r.dn)}　${esc(r.cu)}</p><h1>${esc(r.n)}</h1>${r.en&&r.en!==r.n?`<p class="en" lang="en">${esc(r.en)}</p>`:''}<p class="bd">${mich(r)}${r.m>0?`<span class="tag">米其林${'一二三'[r.m-1]}星</span>`:''}${green(r)}${r.form.map(x=>`<span class="tag">${esc(x)}</span>`).join('')}</p><p class="one">${esc(r.one)}</p></header>
  ${r.warn?`<p class="warn">${esc(r.warn)}</p>`:''}
  <section class="two"><div><h2>價格</h2><p class="pp">${r.pd?`<small>晚餐</small>${rng(r.pd)}`:''}${r.pl?`<small>午餐</small>${rng(r.pl)}`:''}${!r.pd&&!r.pl?'未確認':''}</p>${priceBar(r)}<p>${esc(r.pn||'')}</p><p class="sm">${r.svc?`另加 ${r.svc}% 服務費。`:''}${r.pas?`價格資料時間：${esc(r.pas)}。`:''}${r.ps?ext(r.ps,'價格出處'):''}</p></div>
  <div><h2>訂位</h2><p>${cant?'查不到公開的訂位方式。':r.book.how.map(x=>HOW[x]||esc(x)).join('、')}</p><p>${esc(r.book.note||'')}</p><p class="bt">${r.book.url?ext(r.book.url,'前往訂位','cta'):''}${r.tel?`<a class="lk" href="tel:${esc(r.tel.replace(/[^+\d]/g,''))}">${esc(r.tel)}</a>`:''}</p></div></section>
  <section><h2>營業時間</h2>${hoursChart(r)}</section>
  ${r.food||r.dishes.length?`<section><h2>料理</h2><p>${esc(r.food)}</p>${r.dishes.length?`<ul class="dish">${r.dishes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}</section>`:''}
  ${drinks(r)}
  ${r.story||r.chef||r.gp?`<section><h2>來歷</h2>${chefs(r)}<p>${esc(r.story)}</p>${r.aw.length?`<p>其他獎項：${r.aw.map(esc).join('、')}</p>`:''}</section>`:''}
  ${years(r)}
  <section><h2>評價整理</h2>${rv.g?`<p class="goo"><b>${rv.g}</b> <span>${rv.by?ext(rv.u,rv.by):'Google'} 評分${rv.n?`，約 ${nf(rv.n)} 則`:''}${rv.asof?`（${esc(rv.asof)}）`:''}</span></p>`:''}${rv.good.length||rv.bad.length?`<div class="gb2">${rv.good.length?`<div><h3>常被稱讚</h3><ul>${rv.good.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}${rv.bad.length?`<div><h3>常見意見</h3><ul>${rv.bad.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}</div>`:'<p>公開評價太少，沒有整理。</p>'}${rv.src.length?`<p class="sm">整理自 ${rv.src.map((u,k)=>ext(u,host(u))).join('、')}</p>`:''}</section>
  <section><h2>位置</h2><p>${esc(adr)}</p><ul class="near">${r.near.slice(0,3).map(x=>`<li>${dots(lineOf(x[0]))}<b>${esc(x[0])}</b>${x[1]?' '+esc(/^\d|^[A-Z]/.test(x[1])?x[1]+' 號出口':x[1]):''}，${away(x)}</li>`).join('')}</ul>${r.go?`<p>${esc(r.go)}</p>`:''}${r.ll?'<div id="mini"></div>':''}${r.ap?'<p class="sm">圖上是推估的大概位置，出發前請用 Google 地圖確認。</p>':''}<p class="bt">${ext(nav,'大眾運輸路線','lk')}${ext(gm,'Google 地圖','lk')}${r.ll?`<a class="lk" data-big href="#">在大地圖看</a>`:''}</p></section>
  <section><h2>其他資訊</h2><dl>${f('座位',esc(r.seats))}${f('包廂',r.room&&r.room!=='不詳'?esc(r.room)+(r.roomn?'，'+esc(r.roomn):''):'')}${f('服裝',esc(r.dress))}${f('兒童',esc(r.kids))}${f('停車',esc(r.park))}${f('官方連結',[r.web?ext(r.web,'官網'):'',r.ig?ext(r.ig,'Instagram'):'',r.fb?ext(r.fb,'Facebook'):'',r.mu?ext(r.mu,'米其林指南'):''].filter(Boolean).join('　'))}</dl></section>
  ${r.unsure.length?`<section><h2>待確認</h2><ul class="uns">${r.unsure.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`:''}
  <section class="srcs"><h2>資料來源</h2><ul>${r.src.map(s=>`<li>${ext(s.u,esc(s.t||host(s.u)))}</li>`).join('')}</ul><p class="sm">查核日期 ${esc(r.chk)}</p></section>`;
  if(MINI){MINI.remove();MINI=null}
  if(r.ll){ MINI=makeMap($('#mini'),{scrollWheelZoom:false}); const g=L.layerGroup().addTo(MINI); const pts=[r.ll]; const x=r.near[0],s=x&&!far(x)&&GEO.stations.find(y=>y.name===x[0]); if(s){const e=s.exits.find(y=>y[0]===x[1]&&x[1]);pts.push(e?[e[1],e[2]]:s.p);} route2(MINI,Object.assign({},r,{near:r.near.slice(0,1)}),g); L.marker(r.ll,{icon:L.divIcon({className:'pin star',html:`<span>${svgPin(r)}</span>`,iconSize:[0,0]}),alt:r.n}).addTo(MINI); MINI.fitBounds(L.latLngBounds(pts),{padding:[46,46],maxZoom:17,animate:false}); MINI._z(); }
}
/* 米其林歷年：星級每年都查得到，入選名單 2023 年起才完整 */
const LV=['','一星','二星','三星'];
function yearsOf(r){
  const h=r.mh||{}, k=Object.keys(h); if(!k.length) return [];
  const from=Math.min(PACK[r.c].city.my||2018,...k.map(Number)); let p=0, ever=0; const o=[];
  for(let y=from;y<=2026;y++){const v=h[y], s=+v>0?+v:0; let e='';
    if(s>p) e=p?`升${LV[s]}`:ever?'重新摘星':'摘星'; else if(s<p) e=s?`降${LV[s]}`:v?'掉星':'未上榜';
    o.push({y,v,s,e}); p=s; ever=ever||s;}
  return o;
}
function years(r){
  const a=yearsOf(r); if(!a.length) return '';
  const nm=x=>x.s?LV[x.s]:x.v==='bib'?'必比登':x.v?'入選':'–', old=a[0].y<2023;
  return `<section><h2>米其林歷年</h2><ol class="yrs" style="--n:${a.length}">${a.map(x=>`<li class="${x.s?'on':x.v?'in':'no'}${x.e==='掉星'||x.e==='未上榜'||x.e[0]==='降'?' dn':''}"><em>${x.e}</em><i aria-hidden="true">${x.s?star.repeat(x.s):'<b></b>'}</i><strong>${nm(x)}</strong><small>${x.y}</small></li>`).join('')}</ol><p class="sm">年份是米其林指南的版本年。${old?'星級每年都查得到；入選和必比登在 2022 年以前可能有缺，「–」不代表當年沒入選。':''}</p></section>`;
}
/* 酒水 */
function drinks(r){
  const d=r.dk; if(!d&&!r.cork) return '';
  const yes=(d&&d.l)||[], none=d&&d.no, row=(k,l,nx)=>`<div><dt>${k}</dt><dd>${l.length?l.map(x=>`<p>${x.n&&!/^(餐酒搭配|搭餐酒|酒搭|無酒精搭配|無酒精)$/.test(x.n)?esc(x.n)+'　':''}<b>${x.p?(x.p[0]===x.p[1]?nf(x.p[0]):nf(x.p[0])+'–'+nf(x.p[1]))+' 元':x.inc?'已含在套餐':'價格未公布'}</b></p>`).join(''):nx?'沒有提供':'查不到'}</dd></div>`;
  return `<section><h2>酒水</h2><dl class="dk">${row('搭餐酒',yes.filter(x=>x.k!=='na'),none&&none.includes('al'))}${row('無酒精搭配',yes.filter(x=>x.k==='na'),none&&none.includes('na'))}${r.cork?`<div><dt>自帶酒</dt><dd>${esc(r.cork)}</dd></div>`:''}</dl>${d&&d.t?`<p>${esc(d.t)}</p>`:''}${d&&(d.as||d.u)?`<p class="sm">${d.as?`酒水資料時間：${esc(d.as)}。`:''}${d.u?ext(d.u,'酒水出處'):''}</p>`:''}</section>`;
}
/* 主廚與師承：點名字展開 */
let WHO=null; const whoLoad=()=>WHO?Promise.resolve(WHO):j('data/people.json').then(x=>WHO=x);
const shopA=i=>{const s=WHO.shops[i];return s?`<a href="#/list?c=${s[1]}&r=${encodeURIComponent(i)}">${esc(s[0])}</a><small>${esc(ALL.find(c=>c.id===s[1]).name)}，${esc(s[2])}</small>`:''};
function chefs(r){
  const w=r.ch||[]; if(!w.length) return (r.chef?`<p class="chef">主廚　<b>${esc(r.chef)}</b></p>`:'')+(r.gp?`<p class="chef">集團　<button class="lk" data-who="g:${esc(r.gp)}" aria-expanded="false">${esc(r.gp)}</button></p><div class="who" hidden></div>`:'');
  const bt=x=>`<button class="lk" data-who="${esc(x)}" aria-expanded="false">${esc(x)}</button>`; let c=esc(r.chef||''); const rest=[];
  w.forEach((x,i)=>{const e=esc(x);c.includes(e)?c=c.replace(e,`\u0001${i}\u0002`):rest.push(bt(x));}); c=c.replace(/\u0001(\d+)\u0002/g,(_,i)=>bt(w[+i]));
  return `<p class="chef">主廚　${[c,...rest].filter(Boolean).join('、')}${r.gp?`　集團　<button class="lk" data-who="g:${esc(r.gp)}" aria-expanded="false">${esc(r.gp)}</button>`:''}</p><div class="who" hidden></div>`;
}
function whoBody(k,me){
  const ul=a=>`<ul>${a.map(x=>`<li>${x}</li>`).join('')}</ul>`, grp=g=>{const a=(WHO.groups[g]||[]).filter(i=>i!==me&&WHO.shops[i]);return a.length?`<h3>${esc(g)}的其他店</h3>${ul(a.map(shopA))}`:''};
  if(k.startsWith('g:')) return grp(k.slice(2))||'<p>本站沒有收錄同集團的其他店。</p>';
  const p=WHO.people[k]; if(!p) return '<p>查不到更多公開資料。</p>';
  const now=p.now.filter(i=>i!==me&&WHO.shops[i]);
  const peers=(p.past||[]).map(x=>[x[0],(WHO.places[x[0]]||[]).filter(n=>n!==k&&WHO.people[n]&&WHO.people[n].now.some(i=>WHO.shops[i]))]).filter(x=>x[1].length);
  return `${p.past&&p.past.length?`<h3>待過的店</h3>${ul(p.past.map(x=>`${x[2]&&WHO.shops[x[2]]&&x[2]!==me?shopA(x[2]).replace(/<small>.*/,''):esc(x[0])}${x[1]?`<small>${esc(x[1])}</small>`:''}`))}`:''}${p.by?`<p>師承　${esc(p.by)}</p>`:''}
  ${now.length?`<h3>${esc(k)}的其他店</h3>${ul(now.map(shopA))}`:''}
  ${peers.length?`<h3>同門的店</h3>${peers.map(([a,b])=>`<p class="sm">也待過${esc(a)}</p>${ul(b.flatMap(n=>WHO.people[n].now.filter(i=>i!==me&&WHO.shops[i]).map(i=>`${shopA(i)}<small>${esc(n)}</small>`)))}`).join('')}`:''}
  ${BYID[me]&&BYID[me].gp?grp(BYID[me].gp):''}${p.u?`<p class="sm">${ext(p.u,'經歷出處')}</p>`:''}`;
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-who]'); if(!b) return;
  const box=b.closest('.chef').nextElementSibling, open=b.getAttribute('aria-expanded')==='true'; $$('[data-who]',b.closest('.chef')).forEach(x=>x.setAttribute('aria-expanded','false'));
  if(open){box.hidden=true;return;}
  try{await whoLoad();box.innerHTML=whoBody(b.dataset.who,S.r)||'<p>查不到更多公開資料。</p>';}catch(x){box.innerHTML='<p>資料讀取失敗，請重新整理。</p>';}
  box.hidden=false; b.setAttribute('aria-expanded','true');
});
const host=u=>{if(/google\.[^/]+\/maps/.test(u))return 'Google 地圖';try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return '來源'}};
const wrap=$('#sheetwrap');
function closeSheet(){go({r:''});}
wrap.addEventListener('click',e=>{
  if(e.target.id==='scrim'||e.target.closest('[data-x]')) return closeSheet();
  if(e.target.closest('[data-big]')){e.preventDefault();const r=BYID[S.r];go(Object.assign(blank(),{v:'map'}));setTimeout(()=>{if(MAP){MAP.setView(r.ll,17,{animate:false});MAP._z();hot(r.id,1);}},60);}
});
wrap.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const f=$$('a[href],button:not([disabled])',$('#sheet')).filter(x=>x.offsetParent);if(!f.length)return;if(e.shiftKey&&(document.activeElement===f[0]||document.activeElement.id==='sheet')){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus()}});

/* ---------- 設定、說明 ---------- */
function settings(m){
  const s=T.set; Object.keys(T.S).forEach(T.font);
  const seg=(k,o)=>`<div class="seg" role="group">${Object.entries(o).map(([a,b])=>`<button data-set="${k}" data-val="${a}" aria-pressed="${s[k]===a}">${b}</button>`).join('')}</div>`;
  m.innerHTML=`<div class="set"><h1>設定</h1><p class="lead">改了馬上套用，存在這台裝置。</p>
  <h2>風格</h2><div class="stys">${Object.entries(T.S).map(([k,x])=>`<button class="sty" data-set="style" data-val="${k}" data-style="${k}" aria-pressed="${s.style===k}"><span class="sp" style="font-family:'${x.f}'"><b>鮨</b><i>中山區</i></span><span class="st2"><strong>${x.n}</strong><small>${x.d}</small></span></button>`).join('')}</div>
  <h2>配色</h2><div class="pals">${Object.entries(T.P).map(([k,x])=>`<button class="pal" data-set="pal" data-val="${k}" aria-pressed="${s.pal===k}"><span>${x.c.map(c=>`<i style="background:${c}"></i>`).join('')}</span><strong>${x.n}</strong></button>`).join('')}</div>
  <div class="more"><div><h2>字級</h2>${seg('size',{s:'小',m:'中',l:'大'})}</div><div><h2>動態效果</h2>${seg('motion',{on:'開',off:'關'})}</div><div><h2>地圖街道底圖</h2>${seg('tiles',{on:'顯示',off:'只看區界與捷運'})}</div></div></div>`;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-set]');if(!b)return;T.put(b.dataset.set,b.dataset.val);$$(`[data-set="${b.dataset.set}"]`).forEach(x=>x.setAttribute('aria-pressed',x===b));});
function about(m){
  m.innerHTML=`<div class="abt"><h1>收錄標準與資料來源</h1>${ABOUT.replace('{cities}',ALL.filter(c=>c.ready).map(c=>`${c.name} ${c.n} 間`).join('、')).replace(/\{(\w+):(\w+)\}/g,(_,a,b)=>(ALL.find(c=>c.id===a)||{})[b]||0)}</div>`;
}

/* ---------- 路由 ---------- */
let prevV=null, prevKey=null;
async function load(id){
  if(PACK[id]) return;
  const city=ALL.find(c=>c.id===id), [d,geo,rail]=await Promise.all([j('data/'+id+'.json'),j('data/geo-'+id+'.json'),RAILS[city.rail]||j('data/'+city.rail+'.json')]);
  RAILS[city.rail]=rail; PACK[id]={city,geo,items:d.items};
  /* 別的縣市也有同名行政區（東區、大安區…）時，內部名稱前面加城市名 */
  const key=n=>DUP.has(n)?city.name+n:n; geo.districts.forEach(x=>{x.n=x.name;x.cn=city.name;x.at=city.ats&&city.ats[x.n];x.name=key(x.name)});
  d.items.forEach(r=>{r.c=id;r.dn=r.d;r.d=key(r.d);BYID[r.id]=r; r._s=[r.n,r.en,r.chef,r.a,r.d,r.cu,r.t,r.near.filter(x=>x[2]<=2500).map(x=>x[0]).join(' ')].join(' ').toLowerCase().replace(/臺/g,'台')});
}
/* 把選到的城市併成一份資料 */
let useKey='';
function use(ids){
  if(ids.join()===useKey) return; useKey=ids.join();
  const P=ids.map(i=>PACK[i]), cat=k=>P.flatMap(p=>p.geo[k]||[]), R=[...new Set(P.map(p=>RAILS[p.city.rail]))];
  DATA=P.flatMap(p=>p.items);
  GEO={districts:cat('districts'),around:P.length>1?[]:cat('around'),water:cat('water'),parks:cat('parks'),roads:Object.fromEntries(['a','b','c'].map(k=>[k,P.flatMap(p=>p.geo.roads[k]||[])])),mrt:merge(R.flatMap(r=>r.mrt),'id','path'),stations:merge(R.flatMap(r=>r.stations),'name','lines')};
  CITY={on:P.map(p=>p.city),name:P.length>3?(P.length===ALL.filter(c=>c.ready).length?'全部城市':P.length+' 個城市'):P.map(p=>p.city.name).join('、'),checked:P.map(p=>p.city.checked).sort()[0]};
}
const CN=r=>PACK[r.c].city.name;
/* 相鄰縣市共用的路線與車站合成一筆 */
function merge(a,k,j){const m=new Map(); a.forEach(x=>{const o=m.get(x[k]); if(!o) m.set(x[k],Object.assign({},x)); else o[j]=j==='lines'?[...new Set([...o[j],...x[j]])]:o[j].concat(x[j]);}); return [...m.values()];}
const DN=k=>{const d=GEO.districts.find(x=>x.name===k); return d&&CITY.on.length===1?d.n:k};
const full=r=>{const c=PACK[r.c].city; return (c.fullBy&&c.fullBy[r.dn])||c.full};
/* 網址裡的行政區名對到目前的內部名稱 */
function fixD(){ const H=new Set(GEO.districts.map(d=>d.name)); S.d=[...new Set(S.d.flatMap(x=>H.has(x)?[x]:GEO.districts.filter(d=>d.n===x||x===d.cn+d.n).map(d=>d.name)))]; }
let ticket=0;
async function route(){
  const my=++ticket, s=parse(), ids=s.v==='saved'&&saved.size?ALL.filter(c=>c.ready).map(c=>c.id):s.c;
  if(ids.some(i=>!PACK[i])){ try{await Promise.all(ids.map(load))}catch(e){fail(e);return} if(my!==ticket) return; use(ids); draw(); if(!pop.hidden) drawPop(); return; }
  use(ids); draw();
}
const fail=e=>{$('#main').innerHTML='<div class="empty"><p>資料載入失敗，請重新整理頁面。</p></div>';console.error(e)};
function draw(){
  S=parse(); fixD(); if(S.r&&!BYID[S.r]) S.r='';
  const m=$('#main'), key=link({r:''}), same=prevV===S.v, onlyR=same&&key===prevKey; prevKey=key;
  $$('#top nav a').forEach(a=>{const v=a.dataset.v,on=v===S.v; on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'); if(v==='list'||v==='map')a.href=link({v,r:''});});
  document.body.dataset.v=S.v||'home';
  if(!same&&MAP){MAP.remove();MAP=null}
  if(!same){ m.innerHTML=''; closePop(); }
  if(!same||!onlyR){
    ({'':home,list:list,map:mapView,saved:x=>list(x,true),settings,about})[S.v](m);
    if(!same){scrollTo(0,0);}
  } 
  prevV=S.v;
  const inp=$('#q'); if(document.activeElement!==inp) inp.value=S.q;
  if(S.r){ closePop(); const was=!wrap.hidden; wrap.hidden=false; document.body.classList.add('lock'); sheet(BYID[S.r]); $('#sheet').scrollTop=0; $('#sheet').setAttribute('aria-label',BYID[S.r].n); $('#sheet').focus({preventScroll:true}); if(!was){wrap.classList.remove('in');requestAnimationFrame(()=>wrap.classList.add('in'));} }
  else if(!wrap.hidden){ wrap.hidden=true; wrap.classList.remove('in'); document.body.classList.remove('lock'); if(MINI){MINI.remove();MINI=null} const b=lastFocus&&$(`#main [data-r="${CSS.escape(lastFocus)}"]`); b&&b.focus&&b.focus({preventScroll:true}); }
  document.title=(S.r?BYID[S.r].n+'｜':{list:'名單｜',map:'地圖｜',saved:'收藏｜',settings:'設定｜',about:'收錄標準｜'}[S.v]||'')+'席 '+CITY.name+'高級餐廳';
  $('#brandcity').textContent=CITY.name;
}
let tq; $('#q').addEventListener('input',e=>{clearTimeout(tq);tq=setTimeout(()=>{const q=e.target.value.trim();go({q,r:'',v:S.v==='map'?'map':S.v==='list'?'list':q?'list':S.v},true)},180)});
addEventListener('hashchange',route); addEventListener('resize',()=>closePop());

const j=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return r.json()});
j('data/cities.json').then(c=>{ALL=c.all;DUP=new Set(c.dup||[]);ABOUT=c.about;savedCount();return route()}).catch(fail);
})();
