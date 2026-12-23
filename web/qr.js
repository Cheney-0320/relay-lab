/* 离线 QR 码，固定版本 9-L，字节模式、掩码 0。限定 GitHub 的 HTTPS 地址。 */
function repositoryURL(input){
 const raw=input.trim();
 if(!/^https:\/\/(github\.com\/[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,104}|[a-z0-9][a-z0-9-]{0,38}\.github\.io(?:\/[a-z0-9_.-]{1,100})?)\/?$/i.test(raw)
   ||/\/\.{1,2}\/?$/.test(raw))throw new Error("请输入完整的 GitHub 仓库地址或 github.io 项目首页地址。");
 return raw.replace(/\.git\/?$/i,"")
}
function qrGrid(input){
 const url=repositoryURL(input);
 let bits=[];
 function emit(v,n){for(let i=n-1;i>=0;i--)bits.push((v>>>i)&1)}
 emit(4,4);emit(url.length,8);
 for(let ch of url)emit(ch.charCodeAt(0),8);
 emit(0,4);
 let bytes=[];
 for(let i=0;i<bits.length;i+=8)bytes.push(parseInt(bits.slice(i,i+8).join(''),2));
 for(let i=0;bytes.length<232;i++)bytes.push(i%2?17:236);
 function mul(x,y){
  let r=0;
  while(y){if(y&1)r^=x;x=x<<1^(x&128?285:0);y>>=1}
  return r
 }
 let gen=[1],factor=1;
 for(let i=0;i<30;i++){
   let next=[...gen,0];
   gen.forEach((v,j)=>next[j+1]^=mul(v,factor));
   gen=next;factor=mul(factor,2)
 }
 function encode(words){
   let copy=words.concat(Array(30).fill(0));
   for(let k=0;k<words.length;k++){
     const a=copy[k];
     for(let j=0;j<gen.length;j++)copy[k+j]^=mul(gen[j],a);
   }
   return words.concat(copy.slice(words.length))
 }
 let left=encode(bytes.slice(0,116)),right=encode(bytes.slice(116));
 bits=[];
 for(let i=0;i<146;i++){emit(left[i],8);emit(right[i],8)}
 const n=53,grid=Array.from({length:n},()=>Array(n).fill(null));
 function set(x,y,b){if(x>=0&&y>=0&&x<n&&y<n)grid[y][x]=b?1:0}
 for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
 for(let [x,y] of [[3,3],[n-4,3],[3,n-4]]){
  for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
    let d=Math.max(Math.abs(a),Math.abs(b));set(x+a,y+b,d!==2&&d!==4)
  }
 }
 for(let x of [6,26,46])for(let y of [6,26,46]){
   if((x===6&&y!==26)||(x===46&&y===6))continue;
   for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)set(x+a,y+b,Math.max(Math.abs(a),Math.abs(b))!==1)
 }
 let ver=9;
 for(let k=0;k<12;k++)ver=(ver<<1)^((ver>>>11)*0x1f25);
 ver|=9<<12;
 for(let i=0;i<18;i++){
  const x=n-11+i%3,y=Math.floor(i/3);
  set(x,y,(ver>>>i)&1);set(y,x,(ver>>>i)&1)
 }
 const f=i=>(0x77c4>>>i)&1;
 for(let i=0;i<6;i++)set(8,i,f(i));
 set(8,7,f(6));set(8,8,f(7));set(7,8,f(8));
 for(let i=9;i<15;i++)set(14-i,8,f(i));
 for(let i=0;i<8;i++)set(n-1-i,8,f(i));
 for(let i=8;i<15;i++)set(8,n-15+i,f(i));
 set(8,n-8,1);
 let pos=0,up=true;
 for(let r=n-1;r>0;r-=2){
  if(r===6)r--;
  for(let i=0;i<n;i++){
   const y=up?n-1-i:i;
   for(let x of [r,r-1])if(grid[y][x]===null)set(x,y,bits[pos++]^((x+y+1)&1))
  }
  up=!up
 }
 if(pos!==bits.length)throw new Error("编码长度校验未通过");
 return grid
}
function renderQR(canvas,url){
 const m=qrGrid(url),s=12;
 canvas.width=canvas.height=s*(m.length+8);
 let c=canvas.getContext("2d");c.fillStyle="white";c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle="#102e40";
 m.forEach((row,y)=>row.forEach((v,x)=>{if(v)c.fillRect((x+4)*s,(y+4)*s,s,s)}))
}
if(typeof module!=="undefined"&&module.exports)module.exports={repositoryURL,qrGrid,renderQR};
