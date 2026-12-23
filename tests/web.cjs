// 可选的跨实现测试。node tests/web.cjs，不需要 npm install。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../docs/index.html'),'utf8');
const data=JSON.parse(html.split('type="application/json">')[1].split('</script>')[0]);
const scene=require('../web/scene.js'),model=require('../web/model.js'),qr=require('../web/qr.js');
const add=(a,b)=>a+b;
let count=0;
for(const policy of data.policies){
 data.dates.forEach((s,i)=>{
   const r=model.replay(s,policy.genes,data.table,policy.options);
   assert.deepEqual(r,policy.rows[i]);
   const positions=scene.locate(s,r,18);
   assert.equal(positions.filter(v=>v.changed).length,r.v.moves);
   assert.ok(positions.every(v=>v.p===1));
   assert.equal(new Set(positions.map(v=>v.x+','+v.y)).size,s.staff);
   const final=scene.state(s,r,36);
   assert.equal(final.main,s.actual-r.v.missed);
   assert.equal(final.out,r.v.done);
   assert.ok(r.lanes.every((v,j)=>s.speed[j]>0||v===0));
   count++
 });
 [0,1000,2500,5000].forEach((delta,i)=>{
   const rows=data.dates.map(s=>model.replay({...s,actual:s.actual+delta},policy.genes,data.table,policy.options).v);
   for(const key of Object.keys(rows[0]))assert.equal(rows.map(o=>o[key]).reduce(add,0),policy.totals[i][key])
 })
}
for(const {seed,g,g0,r,r0} of data.pairs){
 for(let flag of [true,false]){
  const trainer=model.trainer(data.training,data.table,data.draws[seed],flag?r:r0,flag);
  for(let i=0;i<24;i++)trainer.advance();
  assert.deepEqual(trainer.history.at(-1).g,flag?g:g0);
  if(seed===42)assert.deepEqual(trainer.history,flag?data.history:data.muteless)
 }
}
for(const url of ["https://github.com/Example/relay-lab","https://example.github.io/relay-lab/"]){
 const grid=qr.qrGrid(url);assert.equal(grid.length,53);
 assert.ok(grid.flat().every(v=>v===1||v===0))
}
for(const invalid of ["javascript:alert(1)","https://github.com/","https://unknown.invalid/test/","https://github.com/test/repo?token=test"])
 assert.throws(()=>qr.qrGrid(invalid));
console.log(count+" decisions, 44 stress totals, 20 evolutions, staffing and QR checks passed.");
