/* 同一条班次记录驱动人员、三条线、读码门、伸缩分流臂和发车。
   坐标为车间示意图，箱体按批次象征物流，不作为逐件仿真。 */
const RelayScene = (() => {
  const W=1040,H=590, duration=36, Y=[129,293,457], U=[249,331,410,574,652,735];
  const clamp=n=>Math.max(0,Math.min(1,n)), blend=(a,b,p)=>a+(b-a)*p;
  const smooth=n=>clamp(n)**2*(3-2*clamp(n)), N=x=>x.toLocaleString("en-US");
  const tag=["A","B","C"], blue="#25445c", teal="#00877f", sand="#f39e35", red="#c34232";
  const steps=[0,2.2,4.2,6.1,8,10.4,12,18,32,36];
  function state(s,r,sec){
    const [t,n,k,yes]=r.final, rate=r.lanes.reduce((a,b)=>a+b,0);
    const run=clamp((sec-18)/14), worked=(t+r.v.extra)*run, sorted=Math.floor(worked*rate+.000001);
    const main=Math.min(s.actual,sorted), out=Math.min(r.v.done,Math.max(0,sorted-s.actual));
    return {run,worked,main,out,sorted,go:sec>=18&&sec<32,phase:steps.filter(x=>x<=sec).length-1,
      count:main+out,complete:sec>=32,truck:smooth((sec-32.4)/3.2)};
  }
  function workPos(i,j){return i===3?[73,99+49*j]:[U[j],Y[i]+48]}
  function locate(s,r,sec){
    const list=[];
    for(let id=1;id<=s.staff;id++){
      const a=id<=9?Math.floor((id-1)/3):3, j=id<=9?(id-1)%3:id-10;
      const b=r.workers.findIndex(ls=>ls.includes(id)), h=r.workers[b].indexOf(id);
      const start=workPos(a,j), end=workPos(b,b===3&&a===3?j:h), changed=a!==b;
      let path=[start];
      const edge=155+((id*7)%4)*7;
      if(changed) path.push([edge,start[1]+(a===3?0:10)],[edge,end[1]+(b===3?0:10)]);
      path.push(end);
      const seg=path.slice(1).map(([x,y],k)=>Math.hypot(path[k][0]-x,path[k][1]-y));
      const len=seg.reduce((x,y)=>x+y,0);
      const startTime=12+((id+1)%3)*.49+(id%2)*.11;
      const p=len?smooth((sec-startTime)/Math.min(4.8,1.05+len/230)):1;
      let dist=len*p, x=end[0],y=end[1],face=1;
      for(let l=0;l<seg.length;l++){
        if(dist<=seg[l] && seg[l]>0){
          x=blend(path[l][0],path[l+1][0],dist/seg[l]);
          y=blend(path[l][1],path[l+1][1],dist/seg[l]);
          face=path[l+1][0]<path[l][0]?-1:1;
          break
        }
        dist-=seg[l];
      }
      list.push({id,a,b,x,y,p,face,path,changed,walk:p>0&&p<1});
    }
    return list.sort((a,b)=>a.y-b.y);
  }
  function draw(c,s,r,sec){
    const st=state(s,r,sec), people=locate(s,r,sec);
    const running=st.go;
    function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
    function rr(x,y,w,h,r,col){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill()}
    function oval(x,y,w,h,col){c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);c.fillStyle=col;c.fill()}
    function poly(p,col){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=col;c.fill()}
    function line(x,y,X,Y,col,n=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=n;c.stroke()}
    function txt(x,y,t,size=16,col=blue,weight=600,align="left"){
      c.textAlign=align;c.textBaseline="middle";c.fillStyle=col;
      c.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
      c.fillText(t,x,y)
    }
    function block(x,y,w,h,d,top,front,side){
      const l=d*.48;
      rect(x,y-h,w,h,front);
      poly([[x,y-h],[x+l,y-h-d],[x+w+l,y-h-d],[x+w,y-h]],top);
      poly([[x+w,y],[x+w+l,y-d],[x+w+l,y-h-d],[x+w,y-h]],side);
    }
    function box(x,y,w,h,external){
      const colors=external?["#84e4ce","#32b8a5","#187969"]:["#ffd28a","#e9a350","#b96832"];
      block(x,y,w,h,12,...colors);
      rect(x+w*.4,y-h,w*.19,h,external?"#c0f5eb":"#ffe6af");
      poly([[x+w*.4,y-h],[x+w*.4+5.76,y-h-12],[x+w*.59+5.76,y-h-12],[x+w*.59,y-h]],"#fff5d9");
      rect(x+3,y-h+3,6,5,"#fff9ea");rect(x+4,y-h+4,4,1,"#678");
    }
    c.save();
    c.scale(c.canvas.width/W,c.canvas.height/H);
    c.lineJoin="round";c.lineCap="round";
    rect(0,0,W,H,"#e4ebef");
    for(let i=0;i<28;i++)line(i*50-260,540,i*50,0,"#d5dfe5");
    for(let y=4;y<539;y+=40)line(0,y,W,y,"#d5dfe5");
    rect(0,0,134,530,"#d3e0e4");
    rect(135,0,56,530,"#ccd9dc");
    rect(137,0,3,530,"#fffef4");rect(185,0,3,530,"#fffef4");
    rect(838,0,202,538,"#c9d6de");
    rect(831,0,7,538,"#fdfcfa");
    for(let i=0;i<3;i++){
      const y=Y[i];
      rect(855,y-79,185,113,"#b2c2cd");
      for(let k=0;k<6;k++)rect(852+k*34,y-82,20,3,"#f9fbfa");
      rect(851,y+31,189,3,"#f6fafb");
      poly([[165,y-38],[153,y-25],[158,y-25],[158,y-8],[172,y-8],[172,y-25],[178,y-25]],"#fffdf0");
    }
    rr(12,14,110,39,7,"#294456");
    txt(67,33,"待命区",18,"#fff",700,"center");
    for(let j=0;j<9;j++){
      const y=99+49*j;
      rr(17,y-38,100,42,5,"#bdced5");rect(22,y-3,91,2,"#f7fcfa");
      txt(32,y-18,String(j+1).padStart(2,"0"),12,"#587688",600,"center");
    }
    // 码头、车厢与驾驶室。发车时三辆车错开驶离。
    function truck(y,i,active){
      const p=active?smooth((sec-32-i*.45)/2.7):0;
      c.save();c.translate(858+p*220,y-9);
      oval(81,12,89,14,"#274a6238");
      function wheel(x){oval(x,7,12,12,"#1f3644");oval(x,7,7,7,"#9bacb8");oval(x,7,3,3,"#465e6c")}
      block(0,2,107,57,23,"#ffffff","#f3f6fb","#b7c8d8");
      rect(0,-14,107,8,"#315471");rect(16,-11,37,3,"#33c3ac");
      for(let a=6;a<106;a+=11)rect(a,-51,1.5,35,"#dce5eb");
      rect(8,-46,64,24,"#eff5f8");
      txt(14,-34,"HUB   "+tag[i],14,"#274a62",800);
      block(111,3,40,39,23,"#70cabd","#14948b","#0b6764");
      rr(116,-31,28,17,3,"#224154");line(120,-28,124,-17,"#78aabc",2);
      poly([[152,-34],[162,-55],[162,-39],[152,-18]],"#304f60");
      rect(111,-9,42,4,"#96e6d9");rect(147,-3,6,6,"#fff5ab");
      rect(1,1,151,7,"#486679");wheel(19);wheel(40);wheel(130);
      if(p>0&&p<1){line(-9,-17,-30,-17,"#f4ffff",3);line(-18,-7,-49,-7,"#fff",2)}
      c.restore();
      txt(947,y+52,!active?"泊位保留":p>.95?"已发车":p>0?"驶离中":st.go?"装车中":"等待装车",15,active?blue:"#7b5960",700,"center");
    }
    function belt(y,i){
      const speed=s.speed[i],fault=!speed, on=running&&!fault;
      const lineColor=fault?red:on?teal:speed<100?"#b76712":blue;
      const phase=st.run*14*(r.lanes[i]/800)*135;
      const plan=sec>=10.4;
      const stateText=fault?"检修停机":st.complete?"已停机":on?(speed<100?"降速运行":"运行中"):sec>=12?"调岗中":"待启动";
      rr(207,y-115,42,30,5,lineColor);txt(228,y-100,tag[i],21,"white",800,"center");
      txt(260,y-100,stateText,17,lineColor,700);
      const number=plan?r.workers[i].length+"岗  "+N(r.lanes[i])+"件/段":(fault?"等待转岗":speed+"% 线速");
      txt(337,y-100,number,15,"#385469");
      for(let j=0;j<6;j++){
        const x=U[j];
        rr(x-21,y+7,42,46,6,plan&&r.workers[i].length>j?"#bbdcd6":"#d3dee4");
        rect(x-14,y+49,28,3,plan&&r.workers[i].length>j?"#2c9184":"#aebfc9");
      }
      rect(204,y-28,611,35,"#49607330");
      for(let x=218;x<813;x+=80){
        block(x,y+5,8,15,6,"#a1b0bc","#516a7a","#304457");rect(x-2,y+4,13,2,"#253f53")
      }
      block(204,y-8,584,13,42,"#425b71","#203b53","#304d64");
      poly([[211,y-24],[228,y-59],[800,y-59],[783,y-24]],fault?"#818f99":"#263948");
      for(let x=213+(phase%19);x<782;x+=19){
        line(x,y-25,x+15,y-57,fault?"#9ba7af":"#4e6575",4);
        line(x+2,y-25,x+17,y-57,"#1e354645",1);
      }
      rect(206,y-17,581,4,"#668298");rect(206,y-23,581,3,"#e1eff3");
      for(let x=218;x<=770;x+=30)oval(x,y-13,2,2,"#c3d4dc");
      for(let x=208;x<786;x+=130){
        rect(x,y-21,27,7,fault?"#e58754":"#f4c151");
        for(let j=0;j<4;j++)line(x+4+6*j,y-20,x+1+6*j,y-15,blue,2)
      }
      // 分流臂在传送带上方循环伸缩，读码门检测通过的包裹。
      rect(481,y-84,13,24,"#415d70");
      if(!fault){
        for(let j=0;j<9;j++){
          let dx=(j*63+phase+18*i)%567;
          if(st.run>0.93 && dx<567*(st.run-.93)/.07)continue;
          const x=216+dx,yy=y-30-(j%2)*6;
          const external=st.out>0 && st.main>=s.actual;
          oval(x+13,yy-1,18,4,"#15263477");
          box(x,yy,21+j%3*3,14+(j%4)*3,external);
        }
        if(on){
          const pulse=.35+.5*Math.abs(Math.sin(sec*7));
          poly([[474,y-86],[491,y-86],[506,y-23],[449,y-23]],"rgba(70,239,209,"+pulse*.44+")");
          line(455,y-23,505,y-23,"#71ffdf",3)
        }
      }
      block(453,y-11,13,65,10,"#c1d5df","#648396","#375069");
      block(447,y-73,62,16,13,"#e9f2f5","#30506b","#223c58");
      rr(452,y-86,51,10,3,"#162d40");
      for(let j=0;j<6;j++)rr(455+8*j,y-84,5,5,1,fault?"#ff7754":on?"#5ef2c7":(j===Math.floor(sec*4)%6?"#fff4aa":"#f7ac36"));
      rect(451,y-52,16,9,"#ffffff");rect(455,y-50,8,4,lineColor);
      // 两连杆的关节按末端位置解算，保持杆长。
      const check=sec>=2.2&&sec<6.1&&!fault?Math.sin((sec-2.2)*Math.PI/3.9)*Math.sin(sec*4):0;
      const bx=684,by=y-69, alpha=(1+Math.sin(phase*.036+i+check*1.8))/2;
      block(bx-14,by+8,32,14,10,"#7b95a4","#364e61","#273a50");
      const ex=bx-44-23*alpha,ey=by+(fault?-10:10+10*alpha);
      const dx=ex-bx,dy=ey-by,len=Math.hypot(dx,dy),q=Math.sqrt(40*40-len*len/4);
      const mx=(bx+ex)/2-dy/len*q,my=(by+ey)/2+dx/len*q;
      for(let [w,col] of [[15,"#583e36"],[12,fault?"#8999a4":"#f8a83b"],[5,fault?"#b9c3cc":"#ffcd66"]]){
        line(bx,by,mx,my,col,w);line(mx,my,ex,ey,col,w)
      }
      for(let [x,b] of [[bx,by],[mx,my],[ex,ey]]){oval(x,b,8,8,"#29455a");oval(x,b,4,4,"#d6e3ea")}
      rect(ex-10,ey+5,20,6,"#425a6b");
      if(fault){
        for(let j=0;j<18;j++)line(512+j*14,y-31,520+j*14,y-48,j%2?"#ffc148":"#59392b",10);
        rr(244,y-56,171,32,5,"#9d392e");txt(329,y-40,"停机  /  禁止投件",16,"white",700,"center");
      }
      const light=on?"#33e59e":fault?"#ff6c58":"#f9c658";
      block(782,y-6,23,44,12,"#f3fafc","#8aa1b0","#658193");
      rr(785,y-42,17,18,2,"#294257");oval(793,y-33,5,5,light);
      rect(793,y-71,5,17,"#364f5e");rr(790,y-84,11,18,4,light);
      if(on)oval(795,y-78,13,13,"#41ffb43a");
      truck(y,i,!fault)
    }
    Y.forEach(belt);
    if(sec>=10.4 && sec<18){
      for(let p of people.filter(p=>p.changed&&p.p<1)){
        c.setLineDash([5,6]);c.beginPath();p.path.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
        c.strokeStyle="#07877695";c.lineWidth=2;c.stroke();c.setLineDash([]);
        const end=p.path.at(-1);oval(...end,5,4,"#068a79")
      }
    }
    function worker(p){
      let {id,x,y,face,walk,changed,b}=p;
      const on=running&&b!==3&&s.speed[b]>0;
      const cycle=sec*12+id,arm=on?Math.sin(sec*5+id)*4:0;
      const swing=walk?Math.sin(cycle)*5:0;
      const vest=changed&&sec>=10.4?"#f6a22d":"#079584",cap=changed&&sec>=10.4?"#ffc44d":"#31bfa7";
      oval(x+1,y,17,5,"#28425735");c.save();c.translate(x,y-(walk?Math.abs(Math.sin(cycle))*2:(sec<32?.9*Math.sin(sec*2+id):0)));c.scale(face,1);
      const shirt="#163950",skin=["#efbd90","#c48356","#f5c79e","#cf9671"][id%4];
      for(let k of [-1,1]){
        line(k*4,-16,k*(5+swing),-3,shirt,6);line(k*(5+swing)-1,-2,k*(5+swing)+3,-2,"#142a3d",5);
        const ax=k*12+(on?1:k*swing*.6),ay=on?-26-arm:-14+swing*k;
        line(k*7,-23,ax,ay,shirt,5);oval(ax,ay,3.2,3.4,skin)
      }
      if(on){rr(10,-32-arm,7,11,2,"#20344b");rect(11,-31-arm,5,4,"#5ff0c5")}
      rr(-9,-27,18,18,4,vest);rect(-9,-16,18,3,"#fffacb");rect(-6,-24,2,9,"#fff9d9");rect(4,-24,2,9,"#fff9d9");
      oval(0,-30,8,8,skin);oval(0,-32,8.5,5.9,shirt);
      if(!on){oval(2,-29,1,1.4,shirt);oval(6,-29,1,1.4,shirt)}
      oval(0,-35.5,10,7.8,cap);rr(-10,-35,22,4,2,cap);rr(-3,-41,6,7,2,"#fff9d0");c.restore();
      rr(x-11,y-22,22,13,3,"#1d3a50");
      txt(x,y-15,String(id).padStart(2,"0"),11.5,"white",800,"center")
    }
    people.forEach(worker);
    rect(0,526,W,64,"#1a364c");
    const items=[["主件已分拣",N(st.main)],["外单已分拣",N(st.out)],["完成作业",Math.floor(st.worked+.00001)+" / "+(r.final[0]+r.v.extra)+" 段"],["调动到位",people.filter(p=>p.changed&&p.p===1).length+" / "+r.final[5]+" 人"]];
    items.forEach(([label,value],i)=>{
      let x=22+i*254; if(i)rect(x-13,543,1,30,"#476072");
      txt(x,557,label,16,"#bdced8",500);
      txt(x+224,557,value,23,i===1?"#79e3c4":"#ffffff",700,"right")
    });
    c.restore();
    return st
  }
  return {draw,state,locate,duration,steps,W,H}
})();
if(typeof module!=="undefined"&&module.exports)module.exports=RelayScene;
