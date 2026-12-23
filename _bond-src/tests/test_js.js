// node tests/test_js.js：確認 JS 計算庫與 Python 結果一致
const F=require("../assets/finance.js"),V=require("./vectors.json");let bad=0;
F.tree_=(d,s,c,n,k,f)=>F.treeValue(F.tree(d,s),c,n,k,f);
for(const [name,a,exp] of V){let v;if(name==="tree")v=F.tree_(...a);else{const [f,k]=name.split(".");v=F[f](...a);if(k)v=v[k]}
if(!(Math.abs(v-exp)<=1e-7*Math.max(1,Math.abs(exp)))){bad++;console.log("不一致",name,a,v,exp)}}
console.log(`${V.length-bad}/${V.length} 通過`);if(typeof process!=="undefined"&&bad)process.exit(1);
