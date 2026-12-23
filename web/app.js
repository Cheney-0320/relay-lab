/* 页面只读取随包的合成实验，所有临时参数与二维码均在本机处理。 */
const data=JSON.parse(document.getElementById("payload").textContent);
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
const num=x=>Number(x).toLocaleString("en-US"), pad=n=>String(n).padStart(2,"0");
const money=x=>(x/100).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const hours=x=>(x/12).toFixed(2),signed=x=>(x>0?"+":"")+money(x);
const fmtBid=b=>b[0]+" 段 × "+b[1]+" 岗", vname=["设备","人力","业务","干线"];
const stations=["A 线","B 线","C 线","待命区"];
const phases=["业务提报","设备报价","人力报价","干线审核","补调协商","方案确认","人员调动","分拣运行","发车结算","本班结束"];
const opt=(v,t)=>'<option value="'+v+'">'+t+'</option>';
const nav=all("[data-tab]"), ctx=$("plant").getContext("2d");
let dayIndex=data.dates.findIndex(s=>s.day==="2025-07-04"),pol=0;
let custom=null,checkpoint=null,s,r,p,sec=0,playing=false,tabName="live",phase=-1,step=0,training=false,elapsed=0;
let stamp=0,raf=0;
const table=(cols,rows)=>'<thead><tr>'+cols.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([row,hi])=>'<tr'+(hi?' class="chosen"':'')+'>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody>';
function metrics(id,fields){
 $(id).innerHTML=fields.map(([k,v,u,cls])=>'<div class="metric '+(cls||'')+'"><span>'+k+'</span><b>'+v+'</b><small>'+u+'</small></div>').join('')
}
function download(text,mime,name){
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([text],{type:mime}));
 link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
function csv(rows,name){
 const lines=rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n');
 download('\ufeff'+lines+'\r\n','text/csv;charset=utf-8',name+'.csv')
}
function frame(ms){
 raf=0;
 const dt=stamp?Math.min(.15,(ms-stamp)/1000):0;stamp=ms;
 if(tabName==="live"&&playing){
   sec=Math.min(36,sec+dt*Number($("speed").value));paint();
   if(sec>=36)play(false)
 }
 if(tabName==="learn"&&training){
   elapsed+=dt;
   if(elapsed>=.88){elapsed=0;step=Math.min(24,step+1);learn();if(step===24)animateTraining(false)}
 }
 if(playing||training)request()
}
function request(){if(!raf)raf=requestAnimationFrame(frame)}
function play(on){
 playing=on;
 if(on){if(sec>=36)sec=0;stamp=0;request()}
 $("play").textContent=playing?"暂停":sec>=36?"重播":"播放"
}
function go(t,auto=false){
 sec=t;play(auto);phase=-1;paint()
}
function animateTraining(on){
 if(on&&busy)return;
 training=on;
 if(on){if(step===24){step=0;learn()}elapsed=0;stamp=0;request()}
 $("eplay").textContent=training?"暂停更新":"播放进化"
}
function switchTab(name){
 play(false);animateTraining(false);tabName=name;
 nav.forEach(b=>{b.classList.toggle("active",b.dataset.tab===name);b.setAttribute("aria-pressed",String(b.dataset.tab===name))});
 all(".view").forEach(el=>{el.hidden=el.id!==name});
 if(name==="learn")learn();
 if(name==="lab")compare();
 if(name==="live")paint();
 window.scrollTo(0,0)
}
nav.forEach(btn=>btn.onclick=()=>switchTab(btn.dataset.tab));
const icons=[
 '<path d="m3 7 9-4 9 4-9 5-9-5Zm0 0v10l9 5 9-5V7M12 12v10M8 5l9 5"/>',
 '<rect x="3" y="4" width="18" height="11" rx="2"/><path d="M5 20h14M12 15v5M6 10h3l2-3 2 5 2-2h3"/>',
 '<circle cx="9" cy="7" r="3"/><path d="M2 20v-2a7 6 0 0 1 14 0v2M16 4a3 3 0 0 1 0 6m2 3q4 1 4 6"/>',
 '<path d="M2 6h13v11H2zm13 4h4l3 4v3h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>'
];
function paint(){
 let st=RelayScene.draw(ctx,s,r,sec);
 $("seek").value=sec;$("clock").textContent=pad(Math.floor(sec))+" / 36s";
 if(phase!==st.phase){phase=st.phase;current()}
 const start=RelayScene.steps[phase],end=RelayScene.steps[phase+1]||36;
 const ratio=end===start?1:(sec-start)/(end-start);
 $("packet").style.left=(Math.min(1,ratio*1.28)*100)+"%";
}
function changeText(a,b){
 let items=[];
 if(a[0]!==b[0])items.push((b[0]>a[0]?"延长":"缩短")+15*Math.abs(b[0]-a[0])+" 分钟");
 if(a[1]!==b[1])items.push((b[1]>a[1]?"增":"减")+Math.abs(b[1]-a[1])+" 岗");
 return items.join("，")||"沿用原配置"
}
function summaryText(){
 const v=r.v;
 return "实到 "+num(s.actual)+" 件，主件未赶上 "+num(v.missed)+" 件。外单兑现 "+num(v.done)+" 件，缺口 "+num(v.short)+" 件。模拟净贡献 "+money(v.net)+" 元。"
}
function current(){
 const a=r.trace[0],last=r.trace.at(-1),b=r.final,v=r.v;
 const target=s.forecast+r.z+r.ask;
 const notEnough=a[3]<r.ask;
 const state=phase<4?phase:phase===4?2:phase===5?3:phase===6?2:phase===7?1:3;
 const actor=[
  ["业务","申请 "+num(r.ask)+" 件","外单意向 "+num(s.orders)+" 件，接单上限 "+num(p.genes[2]*900)+" 件。"],
  ["设备",a[0]+" 段","发车前有 "+s.window+" 段。首报运行 "+a[0]*15+" 分钟。"],
  ["人力",a[1]+" 岗","在场 "+s.staff+" 人，首报总产能 "+num(a[2])+" 件。"],
  ["干线","先批 "+num(a[3])+" 件","预留 "+num(r.z)+" 件，"+(notEnough?"还差 "+num(r.ask-a[3])+" 件。":"申请量在可用容量内。")]
 ];
 if(phase>=4&&last!==a)actor[2]=["人力","补调至 "+last[1]+" 岗",r.trace.slice(1).map((v,i)=>"第 "+(i+1)+" 轮可接 "+num(v[3])+" 件").join("，")+"。"];
 if(phase>=5){
   actor[1]=["设备","确认 "+b[0]+" 段","安排 "+b[0]*15+" 分钟，产能 "+num(b[2])+" 件。"];
   actor[2]=["人力","确认 "+b[1]+" 岗","A / B / C 三线各 "+r.workers.slice(0,3).map(x=>x.length).join("、")+" 人，调动 "+v.moves+" 人。"];
   actor[3]=["干线","承诺 "+num(v.signed)+" 件","保护量 "+num(r.z)+" 件。"+(v.emergency?"触发保底，暂停外单。":"首轮可批 "+num(a[3])+" 件。")];
 }
 const message=[
  ["业务","申请 "+num(r.ask)+" 件","干线"],
  ["设备","可排 "+a[0]+" 段","人力"],
  ["人力","安排 "+a[1]+" 岗","干线"],
  ["干线",notEnough?"退回 "+num(r.ask-a[3])+" 件":"首报可行","业务"],
  ["协调器",r.trace.length>1?"补调 "+(r.trace.length-1)+" 轮":"复核边界","设备与人力"],
  ["干线","确认 "+num(v.signed)+" 件","业务"],
  ["人力","调动 "+v.moves+" 人","分拣区"],
  ["分拣区","回报进度","干线"],
  ["干线",v.missed?"转运 "+num(v.missed)+" 件":"完成发车","协调器"],
  ["协调器","缺口 "+num(v.short)+" 件","业务"]
 ][phase];
 $("from").textContent=message[0];$("signal").textContent=message[1];$("to").textContent=message[2];
 $("messages").innerHTML=actor.map(([who,badge,info],i)=>'<div class="actor '+(state===i?'now':phase>i?'past':'')+'"><span class="ico"><svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'+icons[i]+'</svg></span><div><div class="row"><b>'+who+'</b><strong>'+(phase>=i?badge:"等待回应")+'</strong></div><p>'+(phase>=i?info:["外单邀请","核定运行时长","确认排班人数","检查主件与外单能否同时交付"][i])+'</p></div></div>').join("");
 let title,desc,alarm=false;
 if(phase<3){title="这班能接下多少外单？";desc="先保护 "+num(s.forecast)+" 件预测主件。业务、设备和人力分别报出需求与资源。"}
 else if(phase===3){title=notEnough?"干线退回部分申请":"干线审核通过";desc="全量接单需要 "+num(target)+" 件产能，首报 "+num(a[2])+" 件。";alarm=notEnough}
 else if(phase===4){title=r.trace.length>1?"共 "+(r.trace.length-1)+" 轮补调":"没有新增上调报价";desc=fmtBid(last)+"，当前可批 "+num(last[3])+" 件。"+(r.count?"接下来比较双向换档。":"接下来核对主件保护量。")}
 else if(phase===5){title=v.emergency?"保底排班，暂停接单":changeText(last,b);desc="确认 "+fmtBid(b)+"，签下 "+num(v.signed)+" 件，比首报"+(v.signed>=a[3]?"多":"少")+" "+num(Math.abs(v.signed-a[3]))+" 件。";alarm=!!v.emergency}
 else if(phase===6){title="调动 "+v.moves+" 人";desc="黄帽人员按工号转入新工位。调动计 "+5*v.moves+" 人分钟，费用 "+2*v.moves+" 元。"}
 else if(phase===7){title="主件先行，外单随后";desc="实到 "+num(s.actual)+" 件。每段产能 "+num(r.lanes.reduce((x,y)=>x+y,0))+" 件。"+(v.extra?"主件续作 "+v.extra+" 段。":"箱体表示批次。")}
 else {title=v.missed?"主件需转运":v.short?"外单未全部兑现":"本班完成";desc=summaryText();alarm=v.missed+v.short>0}
 $("award").className=alarm?"warn":"";
 $("award").innerHTML="<b>"+title+"</b><p>"+desc+"</p>";
 $("phase").textContent=phases[phase];
 $("stamp").textContent=(custom?"临时试验":s.day)+"　/　"+p.title;
 $("tag").textContent=phase>=5?"方案已定":"报价阶段";
 all("[data-jump]").forEach((b,i,ls)=>b.classList.toggle("active",sec>=+b.dataset.jump&&(!ls[i+1]||sec<+ls[i+1].dataset.jump)));
}
function fillDetails(){
 const a=r.trace[0],b=r.final,v=r.v;
 metrics("metrics",[["预测主件",num(s.forecast),"件"],["外单意向",num(s.orders),"件"],["首报可接",num(a[3]),"件"],["最终承诺",num(b[3]),"件","good"],["投入人时",hours(v.hours12),"人时"]]);
 const seat=(label,x,selected=false)=>[[label,x[0],x[1],num(x[2]),num(x[3]),hours(x[4])],selected];
 let rows=r.trace.map((x,i)=>seat(i?"补调 "+i:"首报",x));
 r.offers.forEach((v,j)=>rows.push(seat("换档候选 "+(j+1),v)));
 rows.push(seat(v.emergency?"保底":"最终方案",b,true));
 $("quotes").innerHTML=table(["过程","段","岗","容量 / 件","可批 / 件","含调动人时"],rows);
 $("choice").textContent=(r.count?"每种人数保留一份有效报价，本次共 "+r.count+" 份，最多展示前三。":"无有效换档报价。")+"优先接足提报，再比较人时和时长。此处人时未计临时续作。";
 $("moves").innerHTML=r.workers.map((ids,i)=>'<div><strong>'+stations[i]+'</strong><span>'+(ids.map(id=>(id>9?3:Math.floor((id-1)/3))===i?pad(id):'<i>'+pad(id)+'</i>').join(" · ")||"—")+'</span></div>').join("");
 $("liveText").innerHTML="<b>全班复盘　</b>"+summaryText()+(s.kind===8&&v.missed?" 本班次受发车窗口和停线双重限制。":"");
 const tests=[["当前方案",p.options],["锁定设备时长",{radius:data.radius,lock:"time"}],["锁定人员数",{radius:data.radius,lock:"staff"}],["关闭全部协商",{rounds:0,radius:0}]];
 $("whatif").innerHTML=table(["保留当前四个参数","最终排班","外单承诺","外单缺口","主件未赶上","模拟净贡献 / 元","投入人时"],
   tests.map(([label,args],j)=>{
     let opts=j===0?args:{grouped:p.options.grouped,...args};
     if(j===1||j===2)opts={...p.options,lock:args.lock};
     const q=ShiftModel.replay(s,p.genes,data.table,opts),o=q.v;
     return [[label,fmtBid(q.final),num(o.signed),num(o.short),num(o.missed),money(o.net),hours(o.hours12)],j===0]
   }));
 $("without").textContent=p.options.rounds===0&&p.options.radius===0?"恢复协同":"关闭协商";
}
function reloadCase(start=0,auto=false){
 s=custom||data.dates[dayIndex];p=checkpoint||data.policies[pol];
 r=ShiftModel.replay(s,p.genes,data.table,p.options);
 $("policy").innerHTML=data.policies.map((q,i)=>opt(i,q.title)).join("")+(checkpoint?opt("step",p.title):"");
 $("policy").value=checkpoint?"step":String(pol);$("day").value=String(dayIndex);$("kind").value=s.kind;
 fillDetails();go(start,auto)
}
$("kind").innerHTML=data.kinds.map((t,i)=>opt(i,t)).join("");
$("day").innerHTML=data.dates.map((d,i)=>opt(i,d.day.slice(5)+" · "+data.kinds[d.kind])).join("");
$("day").onchange=()=>{dayIndex=+$("day").value;custom=null;reloadCase(0,true)};
$("kind").onchange=()=>{
 const k=+$("kind").value, sample={2:"07-04",4:"06-30",8:"07-16",5:"06-26"};
 dayIndex=data.dates.findIndex(x=>x.kind===k&&(!sample[k]||x.day.slice(5)===sample[k]));
 custom=null;reloadCase(0,true)
};
$("policy").onchange=()=>{if($("policy").value!=="step"){checkpoint=null;savedPolicy=null;pol=+$("policy").value;reloadCase(0,true)}};
let savedPolicy=null;
$("without").onclick=()=>{
 if(p.options.rounds===0&&p.options.radius===0){
   checkpoint=savedPolicy&&savedPolicy.genes.join()==p.genes.join()?savedPolicy:null;
   if(checkpoint&&data.policies.includes(checkpoint)){pol=data.policies.indexOf(checkpoint);checkpoint=null}
   if(!checkpoint&&!savedPolicy)pol=0;
   savedPolicy=null
 }else{
   savedPolicy=p;checkpoint={title:"本组关协商",genes:p.genes,options:{radius:0,rounds:0,grouped:p.options.grouped}}
 }
 reloadCase(6.1,true)
};
$("play").onclick=()=>play(!playing);
$("seek").oninput=()=>go(+$("seek").value);
$("replay").onclick=()=>go(0,true);
$("jumps").innerHTML=[["提报",0],["审核补调",6.1],["换档",10.4],["调岗",12],["运行",18],["发车",32]].map(([name,t])=>'<button data-jump="'+t+'">'+name+'</button>').join("");
all("[data-jump]").forEach(b=>b.onclick=()=>go(+b.dataset.jump,true));
document.addEventListener("keydown",e=>{
 if($("edit").open||$("share").open||["INPUT","SELECT","BUTTON","A"].includes(e.target.tagName))return;
 if(e.code==="Space"){e.preventDefault();if(tabName==="live")play(!playing);if(tabName==="learn")animateTraining(!training)}
 if(tabName==="live"&&["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();go(Math.max(0,Math.min(36,sec+(e.key==="ArrowLeft"?-2:2))))}
});
const machines=[[100,100,100],[100,0,100],[100,100,0],[90,80,95]];
$("custom").onclick=()=>{
 play(false);
 for(let [id,key] of Object.entries({f:"forecast",q:"actual",n:"staff",w:"window",o:"orders"}))$(id).value=s[key];
 $("machine").selectedIndex=machines.findIndex(x=>x.join()==s.speed.join());
 $("risk").selectedIndex=s.risk;
 $("edit").showModal()
};
$("parameters").onsubmit=e=>{
 e.preventDefault();
 custom={...s,forecast:+$("f").value,actual:+$("q").value,staff:+$("n").value,window:+$("w").value,orders:+$("o").value,
   risk:$("risk").selectedIndex,speed:machines[$("machine").selectedIndex]};
 $("edit").close();reloadCase(0,true)
};
$("revert").onclick=()=>{custom=null;$("edit").close();reloadCase()};
all("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).close());

let trialRadius=1,trialSeed=42,trialMutation=true,busy=false;
$("myseed").innerHTML=data.pairs.map(x=>opt(x.seed,x.seed)).join("");
function startTrial(){
 if(busy)return;
 animateTraining(false);
 trialRadius=+$("radius").value;trialSeed=+$("myseed").value;trialMutation=$("mutate").checked;
 const engine=ShiftModel.trainer(data.training,data.table,data.draws[trialSeed],trialRadius,trialMutation);
 data.trial=engine.history;step=0;busy=true;
 $("local").hidden=false;$("version").value="trial";
 const ids=["version","gen","eplay","apply","train","myseed","radius","mutate","saveRun"];
 ids.forEach(k=>$(k).disabled=true);
 function advance(){
  step=engine.history.length-1;
  $("trainNote").textContent="种子 "+trialSeed+"  /  半径 "+trialRadius+"　已评估 "+engine.count()+" 支不同团队，更新 "+step+" / 24";
  learn();
  if(step<24){
    setTimeout(()=>{engine.advance();advance()},85);
  }else{
    busy=false;
    ids.forEach(k=>$(k).disabled=false);
    learn();
    const genes=engine.history.at(-1).g;
    const results=data.dates.map(s=>ShiftModel.replay(s,genes,data.table,{radius:trialRadius}).v);
    const sum=k=>results.reduce((a,b)=>a+b[k],0);
    $("trainNote").textContent="完成 · 种子 "+trialSeed+" / 半径 "+trialRadius+" / "+(trialMutation?"允许变异":"只复制")+"。训练评估 "+engine.count()+" 支不同团队。冻结后检验 56 班，主件误班 "+sum("late")+" 班，外单缺口 "+num(sum("short"))+" 件，净贡献 "+money(sum("net"))+" 元。";
  }
 }
 advance()
}
$("train").onclick=startTrial;
$("saveRun").onclick=()=>{
 const key=$("version").value, seed=key==="trial"?trialSeed:42, radius=key==="trial"?trialRadius:key==="history"?data.radius:data.pairs[0].r0;
 const mut=key==="trial"?trialMutation:key==="history";
 csv([["种子","半径","变异","更新","角色","a","b","c","d","误班班次","主件缺口","外单缺口","贡献元","人时","候选","精英","后代"],...hist().map((v,i)=>[seed,radius,+mut,i,vname[v.role]||"初代",...v.g,v.metrics.late,v.metrics.missed,v.metrics.short,(v.metrics.net/100).toFixed(2),hours(v.metrics.hours12),JSON.stringify(v.pool||[]),JSON.stringify(v.elite||[]),JSON.stringify(v.children||[])])],"relay-training-"+seed)
};

function hist(){return data[$("version").value]}
function learn(){
 const trial=$("version").value==="trial",H=hist(),h=H[step],v=h.metrics,prev=H[Math.max(0,step-1)];
 const track=$("target").value;
 const vals=H.map(o=>o.metrics[track]/(track==="net"?100:track==="hours12"?12:1));
 const lo=Math.min(0,...vals),hi=Math.max(...vals,1)*1.05;
 const x=j=>98+26*j,y=a=>222-189*(a-lo)/(hi-lo);
 let svg='<svg viewBox="0 0 760 268" role="img" aria-label="训练轨迹，共二十四次单角色更新">';
 for(let j=0;j<=4;j++){
  let mark=lo+(hi-lo)*j/4;
  svg+='<path stroke="#dbe4e8" d="M98 '+y(mark)+'H722"/><text x="86" y="'+(y(mark)+5)+'" text-anchor="end">'+num(Math.round(mark))+'</text>';
 }
 for(let j=0;j<=24;j+=4)svg+='<text x="'+x(j)+'" y="247" text-anchor="middle">'+j+'</text>';
 let pts=vals.map((a,i)=>x(i)+','+y(a));
 svg+='<polyline fill="none" stroke="#c4d3da" stroke-width="3.5" points="'+pts.join(" ")+'"/>';
 svg+='<polyline fill="none" stroke="#008576" stroke-width="4" stroke-linejoin="round" points="'+pts.slice(0,step+1).join(" ")+'"/>';
 svg+='<path stroke="#bd782c" stroke-dasharray="4 5" d="M'+x(step)+' '+y(vals[step])+'V222"/>';
 vals.forEach((a,i)=>{svg+='<circle cx="'+x(i)+'" cy="'+y(a)+'" r="'+(i===step?7:3.3)+'" fill="'+(i===step?"#ea9133":i<step?"#008576":"#abc1c8")+'"/>'});
 $("graph").innerHTML=svg+'</svg>';
 metrics("fitmetrics",[["训练班次","112","班"],["主件误班",v.late,"班"],["外单缺口",num(v.short),"件"],["模拟净贡献",money(v.net),"元","good"],["投入人时",hours(v.hours12),"人时"]]);
 $("gen").value=step;$("step").textContent=step+" / 24";
 const desc=["预留时段","岗位增量","接单档位","保护档位"];
 const real=[h.g[0]+" 段","+"+h.g[1]+" 岗",num(h.g[2]*900)+" 件",[60,70,80,90,95][h.g[3]]+"%"];
 $("genegrid").innerHTML=desc.map((title,i)=>'<div class="'+(h.role===i?"chosen":"")+'">'+title+'<b>'+real[i]+'</b></div>').join("");
 $("why").textContent=step===0?"当前是随机初代。观察第 1 步，先看误班，再看净贡献。":"比上一步，主件误班 "+prev.metrics.late+" → "+v.late+" 班，主件缺口 "+prev.metrics.missed+" → "+v.missed+" 件，净贡献变化 "+signed(v.net-prev.metrics.net)+" 元。";
 $("eRole").textContent=step?vname[h.role]+"智能体 · 更新 "+step:"随机初代 · 种子 "+(trial?trialSeed:42);
 const arr=(name,values,hot=false)=>'<h3>'+name+'</h3><div class="bits '+(hot?'hot':'')+'">'+values.map(g=>'<strong>'+g+'</strong>').join("")+'</div>';
 $("family").innerHTML=arr("团队参数 [a, b, c, d]",h.g,true)+(step?
   arr("原代表与 12 个候选",h.pool)+arr("4 个精英",h.elite,true)+arr((trial?trialMutation:$("version").value==="history")?"8 个变异后代":"8 个复制后代",h.children)+
   '<p class="tip">从 '+prev.g[h.role]+' 到 '+h.g[h.role]+'。后代留到该角色下次更新时参评。</p>':
   '<p>每个角色都有一个独立种群。设备决定时长，人力决定岗位，业务决定接单上限，干线决定保护分位。</p><p>拖动滑块查看某一步的候选、精英和后代。第 24 步结束后停止更新。</p>');
 $("back").disabled=busy||step===0;$("forward").disabled=busy||step===24;
 $("gridresult").innerHTML="<table>"+table(["默认种子 · 变异组半径","主件误班","主件未赶上","模拟净贡献 / 元","投入人时"],data.grid.map((q,i)=>[[i+(i===data.radius?" · 入选":""),q.late,num(q.missed),money(q.net),hours(q.hours12)],i===data.radius]))+"</table>";
}
$("version").onchange=()=>{animateTraining(false);learn()};
$("target").onchange=learn;
$("gen").oninput=()=>{animateTraining(false);step=+$("gen").value;learn()};
$("eplay").onclick=()=>animateTraining(!training);
$("back").onclick=()=>{animateTraining(false);step=Math.max(0,step-1);learn()};
$("forward").onclick=()=>{animateTraining(false);step=Math.min(24,step+1);learn()};
$("apply").onclick=()=>{
 const trial=$("version").value==="trial",normal=trial?trialMutation:$("version").value==="history";
 checkpoint={title:(normal?"变异":"复制")+" · 第 "+step+" 步",genes:hist()[step].g,options:{radius:trial?trialRadius:normal?data.radius:data.pairs[0].r0}};
 switchTab("live");reloadCase(0,true)
};
const cols=["策略","主件误班","未赶上 / 件","承诺外单","外单缺口","净贡献 / 元","投入人时","调动人次","补调轮数"];
function statRows(){
 const index=+$("shock").value;
 return data.policies.map(v=>{let m=v.totals[index];return [v.title,m.late,m.missed,m.signed,m.short,money(m.net),hours(m.hours12),m.moves,m.rounds]})
}
function compare(){
 const index=+$("shock").value,a=data.policies[0].totals[index],b=data.policies[2].totals[index];
 $("labtip").innerHTML="<b>协商带来了什么？</b>　与关闭协商相比，模拟净贡献变化 "+signed(a.net-b.net)+" 元，外单缺口从 "+num(b.short)+" 件变为 "+num(a.short)+" 件。主件未赶上本班车 "+num(a.missed)+" 件。只改变事后实到量，保持排班和承诺不变。";
 $("policies").innerHTML=table(cols,statRows().map(([label,...rest],i)=>[['<button data-hint="'+i+'">'+label+'</button>',...rest],i===0]));
 const show=i=>{$("hint").textContent=data.policies[i].title+"　"+data.policies[i].hint+" 本组参数 ["+data.policies[i].genes.join(", ")+"]。"};
 all("[data-hint]").forEach(b=>b.onclick=()=>show(+b.dataset.hint));show(0);
 let win=data.pairs.filter(o=>o.win>0).length,tie=data.pairs.filter(o=>!o.win).length;
 $("pairText").textContent="允许变异在 10 组配对中胜 "+win+" 组、平 "+tie+" 组、负 "+(10-win-tie)+" 组。按完整评分排序。默认种子 42 的结果不能代表所有随机起点。点击上表的策略名称可查看定义。";
 $("paired").innerHTML=table(["随机种子","变异组参数","半径","变异组贡献 / 元","复制组贡献 / 元","差额 / 元","变异组表现"],data.pairs.map(v=>[[v.seed,"["+v.g.join(", ")+"]",v.r,money(v.team.net),money(v.copy.net),signed(v.team.net-v.copy.net),v.win>0?"胜":v.win<0?"负":"平"],v.seed===42]))
}
$("shock").onchange=compare;
$("saveTable").onclick=()=>csv([["额外主件",...cols],...statRows().map(x=>[[0,1000,2500,5000][+$("shock").value],...x])],"relay-comparison");
$("reserves").innerHTML="<table>"+table(["保护量 / 件","60%","70%","80%","90%","95%"],data.table.map((x,i)=>[[["常规","扰动","合并"][i],...x],false]))+"</table>";
$("export").onclick=()=>{play(false);animateTraining(false);$("share").showModal()};
$("saveDay").onclick=()=>csv([["班次","临时试验","策略","预测","实际","意向","保护","首报可接","最终段数","最终岗位","承诺","兑现","外单缺口","误班主件","含调动与续作人时","模拟净贡献元","A线工号","B线工号","C线工号","待命工号"],
 [s.day,custom?"是":"否",p.title,s.forecast,s.actual,s.orders,r.z,r.trace[0][3],r.final[0],r.final[1],r.v.signed,r.v.done,r.v.short,r.v.missed,hours(r.v.hours12),(r.v.net/100).toFixed(2),...r.workers.map(a=>a.map(pad).join(" / "))]],"relay-"+s.day);
$("note").onclick=()=>{
 const old=$("oldNote").value.trim().replace(/\.md$/i,"").replace(/[\[\]<>|#]/g,"")||"RelayLab";
 let text=["# "+s.day+" 中转场协同决策复盘","","[["+old+"]] · 合成班次 · "+(custom?"临时参数":data.kinds[s.kind])+" · "+p.title,"",
 "## 提报与审批","","预测主件 "+s.forecast+" 件，业务申请 "+r.ask+" 件。干线保护 "+r.z+" 件。","",
 ...r.trace.map((b,i)=>"- "+(i?"补调 "+i:"首报")+"　"+fmtBid(b)+"，可批 "+b[3]+" 件。"),
 "- 最后采用 "+fmtBid(r.final)+"，外单承诺 "+r.v.signed+" 件。","","## 工号分配","",
 ...r.workers.map((ids,i)=>"- "+stations[i]+"　"+(ids.map(pad).join("、")||"无")),"","## 履约与反思","",summaryText(),"",
 "团队参数为 ["+p.genes.join(", ")+"]。我能解释一次拒单及一次补调吗？固定岗位后，外单缺口会怎样变化？",""];
 download(text.join("\n"),"text/markdown;charset=utf-8","Relay-"+s.day+".md")
};
function clearQR(){$("saveQR").disabled=true;$("qrpic").hidden=true;$("qrhint").textContent=""}
$("repo").oninput=clearQR;
$("qr").onclick=()=>{
 clearQR();try{
 const url=repositoryURL($("repo").value);renderQR($("qrpic"),url);$("qrpic").hidden=false;$("saveQR").disabled=false;
 $("qrhint").textContent=(url.startsWith("https://github.com/")?"仓库源码　":"演示页面　")+url
 }catch(err){$("qrhint").textContent=err.message}
};
$("saveQR").onclick=()=>{
 const a=document.createElement("a");a.href=$("qrpic").toDataURL("image/png");a.download="RelayLab-QR.png";document.body.appendChild(a);a.click();a.remove()
};
if(location.hostname.endsWith(".github.io"))$("repo").value=location.origin+location.pathname.replace(/index\.html$/,"");
document.addEventListener("visibilitychange",()=>{if(document.hidden){play(false);animateTraining(false)}});
reloadCase(0,!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
