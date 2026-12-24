(function(){"use strict";
var B=document.body,R=B.dataset.root,$=function(s,e){return(e||document).querySelector(s)},$$=function(s,e){return Array.prototype.slice.call((e||document).querySelectorAll(s))};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
/* 深淺色 */
$(".theme").addEventListener("click",function(){var d=document.documentElement,cur=d.dataset.theme||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"),n=cur==="dark"?"light":"dark";d.dataset.theme=n;try{localStorage.setItem("bond-theme",n)}catch(e){}});
/* 手機選單 */
var mb=$(".menu"),veil=$(".veil");
function nav(o){B.classList.toggle("navopen",o);veil.hidden=!o;mb.setAttribute("aria-expanded",o);if(o){var a=$(".side a");a&&a.focus()}}
mb.addEventListener("click",function(){nav(!B.classList.contains("navopen"))});veil.addEventListener("click",function(){nav(false)});
var cu=$(".side [aria-current]"),sd=$(".side");if(cu&&sd&&cu.offsetTop>sd.clientHeight*.6)sd.scrollTop=cu.offsetTop-sd.clientHeight*.4;
/* 本頁目錄 */
var tl=$$(".toc a");if(tl.length&&"IntersectionObserver"in window){var hs=tl.map(function(a){return document.getElementById(a.getAttribute("href").slice(1))});
var upd=function(){var k=0;hs.forEach(function(h,i){if(h&&h.getBoundingClientRect().top<130)k=i});tl.forEach(function(a,i){a.classList.toggle("on",i===k)})},tk=0;addEventListener("scroll",function(){if(!tk){tk=1;requestAnimationFrame(function(){tk=0;upd()})}},{passive:true});upd()}
/* 名詞浮窗 */
var pop=$(".pop"),terms=null,last=null;
function showTerm(a){last=a;(terms?Promise.resolve(terms):fetch(R+"terms.json").then(function(r){return r.json()}).then(function(j){return terms=j})).then(function(t){if(last!==a)return;var q=t[a.dataset.term];if(!q)return;
pop.innerHTML="<b>"+esc(q[0])+"<span lang=en>"+esc(q[1])+"</span></b>"+esc(q[2])+'<br><a href="'+a.getAttribute("href")+'">在名詞庫查看</a>';pop.hidden=false;var r=a.getClientRects()[0],w=pop.offsetWidth,h=pop.offsetHeight,x=Math.max(12,Math.min(r.left,document.documentElement.clientWidth-w-12)),y=r.bottom+8;if(y+h>innerHeight&&r.top-h-8>64)y=r.top-h-8;pop.style.left=x+scrollX+"px";pop.style.top=y+scrollY+"px"}).catch(function(){location.href=a.href})}
function hideTerm(){pop.hidden=true;last=null}
document.addEventListener("click",function(e){var a=e.target.closest(".term");if(a&&!e.ctrlKey&&!e.metaKey){e.preventDefault();last===a?hideTerm():showTerm(a)}else if(!e.target.closest(".pop"))hideTerm()});
/* 搜尋 */
var dlg=$(".sdlg"),inp=$("input",dlg),res=$(".sres",dlg),idx=null,ld=null;
function open(){if(dlg.open)return;nav(false);dlg.showModal();inp.focus();inp.select();if(!ld)ld=fetch(R+"search.json").then(function(r){return r.json()}).then(function(j){idx=j.map(function(q){return{q:q,a:q[1].toLowerCase(),h:q[2].toLowerCase(),x:q[3].toLowerCase()}});run()}).catch(function(){ld=null;res.innerHTML='<p class="none">搜尋索引載入失敗，請檢查網路後再試一次。</p>'})}
$(".searchb").addEventListener("click",open);
document.addEventListener("keydown",function(e){var t=e.target.tagName;if((e.key==="/"&&!/INPUT|TEXTAREA|SELECT/.test(t))||(e.key.toLowerCase()==="k"&&(e.ctrlKey||e.metaKey))){e.preventDefault();open()}if(e.key==="Escape"){hideTerm();if(B.classList.contains("navopen")){nav(false);mb.focus()}}
if(dlg.open&&(e.key==="ArrowDown"||e.key==="ArrowUp")){var l=[inp].concat($$("a",res)),i=l.indexOf(document.activeElement);e.preventDefault();var n=l[(i+(e.key==="ArrowDown"?1:-1)+l.length)%l.length];n.focus()}});
dlg.addEventListener("click",function(e){if(e.target===dlg||e.target.closest(".sres a"))dlg.close()});
function mk(s,ws){var h=esc(s);ws.forEach(function(w){if(w)h=h.replace(new RegExp(esc(w).replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"gi"),function(m){return"\u0001"+m+"\u0002"})});return h.replace(/\u0001/g,"<mark>").replace(/\u0002/g,"</mark>")}
function run(){var v=inp.value.trim().toLowerCase();if(!v){res.innerHTML='<p class="none">可以搜尋觀念、英文縮寫或問題關鍵字，例如「凸性」「CTD」「避險成本」。</p>';return}if(!idx){res.innerHTML='<p class="none">載入中</p>';return}
var ws=v.split(/\s+/),out=[];idx.forEach(function(d){var s=0,ok=ws.every(function(w){var k=0;if(d.a.indexOf(w)>=0)k+=12+(d.a===w?20:0);if(d.h.indexOf(w)>=0)k+=8+(d.h===w?14:0);var p=d.x.indexOf(w);if(p>=0){k+=1;var c=0;while(p>=0&&c<6){c++;p=d.x.indexOf(w,p+1)}k+=c*.5}s+=k;return k>0});if(ok)out.push([s,d])});
out.sort(function(a,b){return b[0]-a[0]});if(!out.length){res.innerHTML='<p class="none">找不到「'+esc(v)+"」。試試較短的詞，或改用英文縮寫。</p>";return}
res.innerHTML=out.slice(0,30).map(function(o){var q=o[1].q,p=-1;ws.forEach(function(w){var i=o[1].x.indexOf(w);if(p<0&&i>=0)p=i});var st=Math.max(0,p-24),sn=(st?"…":"")+q[3].slice(st,st+90)+"…";return'<a href="'+R+q[0]+'"><b>'+mk(q[1],ws)+(q[2]?"<span>"+mk(q[2],ws)+"</span>":"")+"</b><p>"+mk(sn,ws)+"</p></a>"}).join("")}
inp.addEventListener("input",run);$("form",dlg).addEventListener("submit",function(e){if(e.submitter&&e.submitter.value==="x"&&document.activeElement===e.submitter)return;e.preventDefault();var a=$("a",res);if(a&&document.activeElement===inp)a.click();else dlg.close()});
/* 參考頁篩選 */
var fi=$("[data-filter]");if(fi){var its=$$("[data-f]"),grp=$$("[data-g]"),sel=$$("[data-sel]"),op=$(".filter output");var go=function(){var v=fi.value.trim().toLowerCase(),n=0;its.forEach(function(e){var ok=(!v||e.textContent.toLowerCase().indexOf(v)>=0)&&sel.every(function(s){return!s.value||e.dataset[s.dataset.sel]===s.value||(" "+e.dataset[s.dataset.sel]+" ").indexOf(" "+s.value+" ")>=0});e.hidden=!ok;if(ok)n++});grp.forEach(function(g){g.hidden=!$("[data-f]:not([hidden])",g)});op.textContent=(v||sel.some(function(s){return s.value}))?(n?"符合 "+n+" 筆":"沒有符合的項目"):""};fi.addEventListener("input",go);sel.forEach(function(s){s.addEventListener("change",go)})}
/* 複製 */
$$(".copy").forEach(function(b){b.addEventListener("click",function(){navigator.clipboard.writeText($("code",b.parentNode).textContent).then(function(){b.textContent="已複製";setTimeout(function(){b.textContent="複製"},1600)},function(){b.textContent="請手動選取"})})});
/* 圖表提示 */
window.bondHover=function(box,svg,d){var bx=svg.dataset.box.split(",").map(Number),g=$(".hover",svg),tip=null,vb=svg.viewBox.baseVal;
function near(xs,v){var k=0;for(var i=1;i<xs.length;i++)if(Math.abs(xs[i]-v)<Math.abs(xs[k]-v))k=i;return k}
function f(v){var a=Math.abs(v),s=a>=1000?v.toLocaleString("en-US",{maximumFractionDigits:0}):String(+v.toFixed(a>=100?2:4));return s.replace("-","−")}
function mv(e){var r=svg.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*vb.width;if(px<bx[0]-6||px>bx[1]+6)return hide();var v=d.a+(px-bx[0])/(bx[1]-bx[0])*(d.b-d.a),xs=d.s[0][1],k=near(xs,v),x=xs[k],X=bx[0]+(x-d.a)/(d.b-d.a)*(bx[1]-bx[0]);
g.innerHTML='<line class="ref" x1="'+X+'" x2="'+X+'" y1="'+bx[2]+'" y2="'+bx[3]+'"/>';if(!tip){tip=document.createElement("div");tip.className="tip";box.appendChild(tip)}
tip.innerHTML="<div>"+esc(d.x)+"<b>"+f(x)+"</b></div>"+d.s.map(function(s,i){var j=near(s[1],x);return s[2][j]==null||Math.abs(s[1][j]-x)>(d.b-d.a)*.03?"":'<div class="c'+((s[3]||i%8+1))+'"><i></i>'+esc(s[0])+"<b>"+f(s[2][j])+"</b></div>"}).join("");
var L=X/vb.width*r.width;tip.style.top=bx[2]/vb.height*r.height+"px";tip.style.left=(L+tip.offsetWidth+16>r.width?Math.max(0,L-tip.offsetWidth-12):L+12)+"px"}
function hide(){g.innerHTML="";if(tip){tip.remove();tip=null}}
svg.addEventListener("pointermove",mv);svg.addEventListener("pointerdown",mv);svg.addEventListener("pointerleave",hide)};
$$("figure[data-plot]").forEach(function(F){var d=JSON.parse(F.dataset.plot);$$("svg.plot",F).forEach(function(s){window.bondHover(s.parentNode,s,d)})});
})();
