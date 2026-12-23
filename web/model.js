/* 可交互的单班重算。决策函数 decide 只读班前变量，close 负责事后结算。
   tests/web.cjs 将所有班次及各个对照与 Python 生成的快照逐项比较。 */
const ShiftModel=(()=>{
 const menus=new Map();
 function menu(speed){
  const k=speed.join(',');
  if(menus.has(k))return menus.get(k);
  let rows=[];
  for(let a=0;a<=6;a++)for(let b=0;b<=6;b++)for(let c=0;c<=6;c++){
   const n=a+b+c,split=[a,b,c];
   if(n<9||split.some((n,i)=>speed[i]===0?n!==0:n<2))continue;
   const lanes=split.map((m,i)=>Math.floor(Math.min(m*[145,132,126][i],[822,756,723][i])*speed[i]/100));
   const rate=lanes.reduce((x,y)=>x+y),moves=n-split.reduce((x,y)=>x+Math.min(3,y),0);
   if(!rows[n]||rate>rows[n].rate||(rate===rows[n].rate&&moves<rows[n].moves))
    rows[n]={split,lanes,rate,moves};
  }
  menus.set(k,rows);return rows;
 }
 function roster(split,staff){
  const homes=[[1,2,3],[4,5,6],[7,8,9]];
  let pool=homes.flatMap((l,i)=>l.slice(split[i]));
  for(let i=10;i<=staff;i++)pool.push(i);
  return [...homes.map((l,i)=>l.slice(0,split[i]).concat(pool.splice(0,Math.max(0,split[i]-3)))),pool];
 }
 function rank(a,b){return b[3]-a[3]||a[4]-b[4]||a[0]-b[0]||a[1]-b[1]}
 function decide({speed,staff,orders,forecast,window:w,risk},g,table,opts={}){
  const {radius=3,rounds=2,lock="",grouped=true,exhaustive=false}=opts;
  const [a,b,c,d]=g,rows=menu(speed),max=Math.min(rows.length-1,staff);
  if(!rows[max])throw new Error("两条以上可用线且至少 9 岗");
  const ask=Math.min(c*900,orders), z=table[grouped?risk:2][d],need=forecast+z;
  function bid(t,n){
   const {rate,moves}=rows[n],k=rate*t;
   return [t,n,k,Math.min(ask,Math.max(0,k-need)),3*n*t+moves,moves]
  }
  let p=bid(Math.min(w,Math.ceil(forecast/rows[max].rate)+a),Math.min(9+b,max));
  const trace=[p],offers=[];
  for(let i=0;!exhaustive&&i<rounds&&p[2]<need+ask;i++){
   let [t,n]=p;
   const choices=[[t+1,n],[t,n+1],[t+1,n+1]]
    .filter(([u,m])=>u<=w&&m<=max&&(lock!=="time"||u===t)&&(lock!=="staff"||m===n))
    .map(([u,m])=>bid(u,m));
   if(!choices.length)break;
   const fit=choices.filter(v=>v[2]>=need+ask);
   p=fit.length?fit.sort(rank)[0]:choices.sort((a,b)=>b[2]-a[2]||a[4]-b[4])[0];
   trace.push(p)
  }
  if(radius||exhaustive){
   // 网页端直接穷举每个报价区间，独立检验 Python 的单调性剪枝。
   for(let n=9;n<=max;n++){
    const list=[];
    for(let t=1;t<=w;t++){
     if(!exhaustive&&(Math.abs(t-p[0])>radius||Math.abs(n-p[1])>radius))continue;
     if(lock==='time'&&p[0]!==t||lock==='staff'&&p[1]!==n)continue;
     const v=bid(t,n);if(v[2]>=need)list.push(v)
    }
    if(list.length)offers.push(list.sort(rank)[0])
   }
   if(offers.length)p=offers.sort(rank)[0]
  }
  const emergency=+(p[2]<need);
  if(emergency){p=bid(w,max);p[3]=0}
  return {ask,z,trace,offers:offers.slice(0,3),count:offers.length,final:p,
    lanes:rows[p[1]].lanes,workers:roster(rows[p[1]].split,staff),emergency}
 }
 function close(r,actual,window){
  const [t,n,k,signed,h,moves]=r.final, rate=r.lanes.reduce((a,b)=>a+b,0);
  const extra=Math.max(0,Math.min(window,Math.ceil(actual/rate))-t);
  const missed=Math.max(0,actual-rate*(t+extra)),done=Math.min(signed,Math.max(0,k-actual)),short=signed-done;
  return {late:+(missed>0),missed,net:23*done-85*short-45*missed-200*moves,short,
   hours12:h+3*n*extra,emergency:r.emergency,rounds:r.trace.length-1+(r.count>0),done,signed,moves,extra};
 }
 function replay(s,g,table,options){
   const r=decide(s,g,table,options);r.v=close(r,s.actual,s.window);delete r.emergency;return r;
 }
 // 对手方三维参数固定，只在训练集上更新一个角色。tape 仅含随机数，不含决策结果。
 function trainer(records,table,tape,radius,mutate){
  if(records.some(x=>x.part!==1)||!records.length)throw Error('训练器仅读取训练班次');
  const pops=tape.pops.map(row=>row.slice()),team=pops.map(row=>row[0]),limits=[8,9,10,4],cache=new Map();
  function evaluate(genes){
    const key=genes.join(".");
    if(!cache.has(key)){
     let result={};
     for(let s of records){
      let v=replay(s,genes,table,{radius}).v;
      for(let k in v)result[k]=(result[k]||0)+v[k]
     }
     cache.set(key,result)
    }
    return cache.get(key)
  }
  function cmp(x,y){
   return x.late-y.late||x.missed-y.missed||y.net-x.net||x.short-y.short||
      x.hours12-y.hours12||x.emergency-y.emergency||x.rounds-y.rounds
  }
  const snap=()=>({g:team.slice(),metrics:evaluate(team)}),history=[snap()];
  function advance(){
   const j=history.length-1,i=j%4;
   if(j>=24)return;
   function score(a){const trial=team.slice();trial[i]=a;return evaluate(trial)}
   const pool=[team[i],...pops[i]], elite=pool.slice().sort((a,b)=>cmp(score(a),score(b))).slice(0,4);
   const children=tape.ops[j].map(([parent,delta])=>Math.min(limits[i],Math.max(0,elite[parent]+(mutate?delta:0))));
   pops[i]=elite.concat(children);
   team[i]=elite[0];
   history.push({role:i,pool,elite,children,...snap()})
  }
  return {history,advance,count:()=>cache.size}
 }

 return {decide,close,replay,trainer}
})();
if(typeof module!=="undefined"&&module.exports)module.exports=ShiftModel;
