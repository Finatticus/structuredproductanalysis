/* 互動工具用的計算庫。與 finance/（Python）逐項對照測試，見 tests/。利率以小數、價格以面額 100 計。 */
(function(g){"use strict";
var F={};
F.solve=function(f,lo,hi){var a=f(lo),b=f(hi);if(a===0)return lo;if(b===0)return hi;if(a*b>0)return NaN;for(var i=0;i<200;i++){var m=(lo+hi)/2,v=f(m);if(v===0||(hi-lo)<1e-13)return m;if(a*v<0)hi=m;else{lo=m;a=v}}return(lo+hi)/2};
F.price=function(c,y,T,q){q=q||2;var n=Math.round(T*q),i=y/q,k=100*c/q,p=0;for(var j=1;j<=n;j++)p+=k/Math.pow(1+i,j);return p+100/Math.pow(1+i,n)};
F.priceFrac=function(c,y,T,q){q=q||2;var n=Math.ceil(T*q-1e-9),w=T*q-(n-1),i=1+y/q,k=100*c/q,p=0;for(var j=0;j<n;j++)p+=k/Math.pow(i,w+j);return p+100/Math.pow(i,w+n-1)-k*(1-w)};
F.modified=function(c,y,T,q){q=q||2;var n=Math.round(T*q),i=1+y/q,k=100*c/q,s=0,p=0;for(var j=1;j<=n;j++){var a=(k+(j===n?100:0))/Math.pow(i,j);p+=a;s+=a*j/q}return s/p/i};
F.convexity=function(c,y,T,q){q=q||2;var n=Math.round(T*q),i=1+y/q,k=100*c/q,s=0,p=0;for(var j=1;j<=n;j++){var a=(k+(j===n?100:0))/Math.pow(i,j);p+=a;s+=a*j*(j+1)/i/i}return s/p/q/q};
F.hpr=function(c,y0,T,h,y1,re,q){q=q||2;var p0=F.price(c,y0,T,q),pu=T-h>1e-9?F.price(c,y0,T-h,q):100,p1=T-h>1e-9?F.price(c,y1,T-h,q):100,n=Math.round(h*q),k=100*c/q,fv=0;for(var j=1;j<=n;j++)fv+=k*Math.pow(1+re/q,n-j);var t=(p1+fv)/p0-1;return{p0:p0,p1:p1,coupon:k*n,reinv:fv-k*n,pull:pu-p0,rate:p1-pu,total:t,ann:q*(Math.pow(1+t,1/n)-1)}};
F.interp=function(x,xs,ys){if(x<=xs[0])return ys[0];for(var i=1;i<xs.length;i++)if(x<=xs[i]){var w=(x-xs[i-1])/(xs[i]-xs[i-1]);return ys[i-1]*(1-w)+ys[i]*w}return ys[ys.length-1]};
F.priceCurve=function(c,T,z,q){q=q||2;var n=Math.round(T*q),k=100*c/q,p=0;for(var j=1;j<=n;j++)p+=(k+(j===n?100:0))*Math.pow(1+z(j/q)/q,-j);return p};
F.cdf=function(x){var s=x<0?-1:1,a=Math.abs(x)/Math.SQRT2,r;if(a<3){var t=a,u=a;for(var n=1;n<90;n++){u*=-a*a/n;t+=u/(2*n+1)}r=2/Math.sqrt(Math.PI)*t}else{var f=0;for(var m=60;m>0;m--)f=m/2/(a+f);r=1-Math.exp(-a*a)/Math.sqrt(Math.PI)/(a+f)}return .5*(1+s*r)};
F.merton=function(V,D,r,s,T){var v=s*Math.sqrt(T),d1=(Math.log(V/D)+(r+s*s/2)*T)/v,d2=d1-v,E=V*F.cdf(d1)-D*Math.exp(-r*T)*F.cdf(d2),B=V-E,y=-Math.log(B/D)/T,pd=F.cdf(-d2);return{E:E,D:B,y:y,spread:y-r,pd:pd,rec:pd>0?V*Math.exp(r*T)*F.cdf(-d1)/(D*pd):1}};
F.tree=function(dfs,vol){var rs=[],Q=[1];dfs.forEach(function(d,i){var u=Math.exp(2*vol),sm=Q.reduce(function(a,b){return a+b},0),b=d<sm?F.solve(function(b){var s=0;for(var j=0;j<Q.length;j++)s+=Q[j]/(1+b*Math.pow(u,j));return s-d},0,10):0,r=[],N=[];for(var j=0;j<=i;j++)r.push(b*Math.pow(u,j));for(j=0;j<i+2;j++)N.push(0);Q.forEach(function(q,j){var x=q/(1+r[j])/2;N[j]+=x;N[j+1]+=x});rs.push(r);Q=N});return rs};
F.treeValue=function(rs,c,n,call,first){var k=100*c,V=[];for(var j=0;j<=n;j++)V.push(100);for(var i=n-1;i>=0;i--){var W=[];for(j=0;j<=i;j++){var v=((V[j]+V[j+1])/2+k)/(1+rs[i][j]);if(call!=null&&i>=first&&i>0)v=Math.min(v,call);W.push(v)}V=W}return V[0]};
F.netAccessYield=function(y,h,u,m,x){return(1+y)*(1-m)*Math.pow((1-x)/(1+u),1/h)-1};
F.auctionClear=function(Q,nc,b){var L=Q-nc,o=b.map(function(_,i){return i}).sort(function(i,j){return b[i][0]-b[j][0]}),w=b.map(function(){return 0}),h=null,s=1;o.forEach(function(i){var q=b[i][1];if(L<=1e-12||q<=0)return;w[i]=Math.min(q,L);h=b[i][0];s=Math.min(1,Math.ceil(+(w[i]/q*1e4).toFixed(6))/1e4);L-=w[i]});return{high:h,share:s,won:w,short:Math.max(0,L)}};
F.auctionCoupon=function(y){return Math.max(.125,Math.floor(y*8+1e-9)/8)};
F.updatedNav=function(n,d,dy,x){return n*(1-d*dy)*(1+x)};
F.hedgeCost=function(rd,rf,basis,days){var t=days/360,f=(1+rd*t)/(1+rf*t);return(1-f)/t+basis};
F.cf=function(c,yr,mo){var z=Math.floor(mo/3)*3,v=z<7?z:3,a=1/Math.pow(1.03,v/6),b=c/2*(6-v)/6,n=z<7?2*yr:2*yr+1,C=1/Math.pow(1.03,n),d=c/.06*(1-C);return Math.round((a*(c/2+C+d)-b)*1e4)/1e4};
/* 影響因子專區：可用小數年期、可指定還本金額；殖利率拆解 */
F.pv=function(c,y,T,q,red){q=q||2;red=red==null?100:red;var n=Math.max(1,Math.ceil(T*q-1e-9)),w=T*q-(n-1),i=1+y/q,k=100*c/q,p=0;for(var j=0;j<n;j++)p+=k/Math.pow(i,w+j);return p+red/Math.pow(i,w+n-1)-k*(1-w)};
F.ytm=function(P,c,T,q,red){q=q||2;return F.solve(function(y){return F.pv(c,y,T,q,red)-P},-.5*q,20)};
F.move=function(c,y0,T,h,parts,q){var p0=F.pv(c,y0,T,q),T1=T-h,pt=T1>1e-6?F.pv(c,y0,T1,q):100,s=parts.reduce(function(a,b){return a+b},0),p1=T1>1e-6?F.pv(c,y0+s,T1,q):100,k=T1<=1e-6?0:Math.abs(s)>1e-7?(p1-pt)/s:(F.pv(c,y0+1e-6,T1,q)-F.pv(c,y0-1e-6,T1,q))/2e-6;return{p0:p0,pt:pt,p1:p1,coupon:100*c*h,roll:pt-p0,parts:parts.map(function(x){return x*k}),y1:y0+s,total:p1-p0+100*c*h}};
F.breakeven=function(c,y,T,h,q){var p0=F.pv(c,y,T,q);return F.solve(function(d){return F.pv(c,y+d,T-h,q)-p0+100*c*h},-.5,5)};
F.fit=function(pts,x){var m=pts.length;if(!m)return null;var ts=pts.map(function(p){return p[0]}),lo=Math.min.apply(0,ts),hi=Math.max.apply(0,ts),my=pts.reduce(function(a,p){return a+p[1]},0)/m,mx=ts.reduce(function(a,b){return a+b},0)/m,b=0;if(m>=2&&hi-lo>=1){var a=0,d=0;pts.forEach(function(p){a+=(p[0]-mx)*(p[1]-my);d+=(p[0]-mx)*(p[0]-mx)});b=a/d}var f=function(t){return my+b*(Math.min(hi,Math.max(lo,t))-mx)},r=pts.map(function(p){return p[1]-f(p[0])}),sd=m>2?Math.sqrt(r.reduce(function(a,b){return a+b*b},0)/(m-(hi-lo>=1?2:1))):0;return{at:f(x),f:f,lo:lo,hi:hi,sd:sd,slope:b,res:r}};
/* 證券代碼檢查碼 */
var CS="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ*@#";
F.isinDigit=function(b){var d=b.split("").map(function(c){return CS.indexOf(c)}).join("").split("").reverse(),s=0;d.forEach(function(x,i){x=+x;if(i%2===0)x*=2;s+=Math.floor(x/10)+x%10});return(10-s%10)%10};
F.cusipDigit=function(b){var s=0;b.split("").forEach(function(c,i){var v=CS.indexOf(c)*(1+i%2);s+=Math.floor(v/10)+v%10});return(10-s%10)%10};
F.averageRating=function(r){var v=r.filter(function(x){return x!=null});return v.length?Math.floor(v.reduce(function(a,b){return a+b},0)/v.length+.5):null};
F.indexRating=function(r){var v=r.filter(function(x){return x!=null}).sort(function(a,b){return a-b});return v.length?v.length>1?v[1]:v[0]:null};
g.BondFin=F;if(typeof module!=="undefined")module.exports=F;
})(typeof window!=="undefined"?window:globalThis);
