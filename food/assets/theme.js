/* 風格與配色：先於畫面載入，避免閃爍 */
(function(){
  var S={
    sign:{n:'招牌',d:'粗體招牌字，色塊分區',f:'WDXL Lubrifont TC',q:'WDXL+Lubrifont+TC'},
    menu:{n:'菜單',d:'宋體，細線與點線',f:'Noto Serif TC',q:'Noto+Serif+TC:wght@500;900'},
    note:{n:'手寫',d:'楷體，像隨身筆記',f:'LXGW WenKai TC',q:'LXGW+WenKai+TC:wght@400;700'},
    plain:{n:'素面',d:'黑體，沒有裝飾',f:'Noto Sans TC',q:''}
  };
  var P={
    celadon:{n:'青瓷',c:['#E3EBE5','#0F5C4A','#D9411E','#E9B323','#12241E']},
    ink:{n:'墨',c:['#F4F4F2','#111111','#C4161C','#8A8A85','#111111']},
    rouge:{n:'胭脂',c:['#F3DCE0','#B0103A','#3B0B1B','#E98C74','#3B0B1B']},
    yuzu:{n:'柚子',c:['#F6D743','#1B1A12','#A80D24','#1F5FA8','#1B1A12']},
    night:{n:'夜街',c:['#15142B','#FF6A94','#39D0C8','#FFC94D','#F3EEFF'],dark:1},
    deep:{n:'深海',c:['#0B2B33','#F5B83D','#EF7F63','#7FC8BD','#EAF5F3'],dark:1}
  };
  var D={style:'sign',pal:'celadon',size:'m',motion:'on',tiles:'on'},s={};
  try{s=JSON.parse(localStorage.getItem('seat.set')||'{}')}catch(e){}
  for(var k in D) if(!s[k]) s[k]=D[k];
  if(!S[s.style]) s.style=D.style; if(!P[s.pal]) s.pal=D.pal;
  var loaded={};
  function font(id){
    var q=S[id].q; if(!q||loaded[id]) return; loaded[id]=1;
    var l=document.createElement('link'); l.rel='stylesheet'; l.href='https://fonts.googleapis.com/css2?family='+q+'&display=swap'; document.head.appendChild(l);
  }
  function apply(){
    var h=document.documentElement; h.dataset.style=s.style; h.dataset.pal=s.pal; h.dataset.size=s.size; h.dataset.motion=s.motion;
    h.dataset.tone=P[s.pal].dark?'dark':'light'; font(s.style);
    var m=document.querySelector('meta[name=theme-color]'); if(m) m.content=P[s.pal].c[0];
  }
  window.THEME={S:S,P:P,set:s,font:font,apply:apply,put:function(k,v){s[k]=v;try{localStorage.setItem('seat.set',JSON.stringify(s))}catch(e){}apply();}};
  apply();
})();
