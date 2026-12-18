// Shared canvas renderer. Every hall uses its own original artwork and selected light configuration.
function glow(x,y,r,c,a){
 if(a<=0||r<=0)return;
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,'rgba('+c+','+a+')');g.addColorStop(.2,'rgba('+c+','+(a*.65)+')');g.addColorStop(1,'rgba('+c+',0)');
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(',')}
function flowRay(x,y,ex,ey,c,a,t,i){
 const midx=(x+ex)/2+Math.sin(t*1.6+i)*50,midy=(y+ey)/2;
 const gr=ctx.createLinearGradient(x,y,ex,ey);gr.addColorStop(0,'rgba('+c+','+(a*.85)+')');gr.addColorStop(.5,'rgba('+c+','+(a*.35)+')');gr.addColorStop(1,'rgba('+c+',0)');
 ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(midx,midy,ex,ey);
 ctx.strokeStyle=gr;ctx.lineWidth=3+5*(1-(i%7)/7);ctx.stroke();
 const u=(t*.42+i*.19)%1,px=(1-u)*(1-u)*x+2*(1-u)*u*midx+u*u*ex,py=(1-u)*(1-u)*y+2*(1-u)*u*midy+u*u*ey;
 glow(px,py,15+16*Math.sin(Math.PI*u),c,a*.8);
}
function drawWednesday(t){
 const sources=seat===0?[[.30,.41],[.71,.41]]:[[.345,.405],[.70,.405]];
 sources.forEach(([x,y],j)=>{
  x*=1400;y*=788;const c=j?'220,45,190':'192,170,255';
  glow(x,y,90,c,.8);
  for(let i=0;i<28;i++){
   const u=(t*.38+i/28)%1,angle=i*2.399+t*.25,ex=x+(700-x)*u+Math.cos(angle)*380*u,ey=y+u*440+Math.sin(angle)*85*u;
   ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.sin(angle)*130,y+90,ex,ey);ctx.strokeStyle='rgba('+c+','+(.16*(1-u))+')';ctx.lineWidth=2+6*(1-u);ctx.stroke();glow(ex,ey,14+25*u,c,.5*(1-u));
  }
 });
 const pts=seat===0?[[.12,.97],[.88,.97]]:[[.06,.87],[.21,.82],[.31,.74],[.66,.76],[.83,.87],[.94,.81]];
 pts.push([.5,.57]);pts.forEach(([x,y],k)=>{
  x*=1400;y*=788;
  for(let i=0;i<24;i++){
   const u=(t*.7+i/24)%1,dx=Math.sin(i*4+t*2+u*7)*(25+25*(1-u)),dy=-u*(k===pts.length-1?270:155);
   glow(x+dx,y+dy,24*(1-u)+9,i%2?'183,64,255':'238,133,255',.48*(1-u));
  }
 });
}
function drawPeace(t){
 const x=700,y=394,c='255,224,150';glow(x,y,320,'112,166,255',.19);
 for(let i=0;i<22;i++){
  const a=i*2.399+t*.07,sx=x+Math.cos(a)*680,sy=y+Math.sin(a)*385;
  flowRay(sx,sy,x+Math.cos(a)*90,y+Math.sin(a)*90,c,.36,t,i);
 }
 glow(x,y,110,c,.13+.06*Math.sin(t));
}
function drawSpecial(t,setting){
 if(!setting)return;
 const intensity=setting.strength/100;if(!intensity)return;
 const multi=setting.hall.id==='tara-21';
 const y=setting.effect==='상공'?.17:setting.effect==='중앙 수정체'?.49:setting.effect==='양손'?.60:.49;
 const colors=multi?['#4b9bff','#fff9df','#67f9a3','#ff5f7a','#ffd678'].map(rgb):[rgb(setting.color)];
 let sources=multi?[[.16,y],[.32,y],[.5,y],[.68,y],[.84,y]]:setting.effect==='양손'?[[.39,y],[.61,y]]:setting.effect==='전신'?[[.5,.25],[.5,.48],[.5,.64]]:[[.5,y]];
 if(!multi&&['arcturian-team','pleiadian-team','sirian-team'].includes(setting.hall.id)&&setting.effect!=='상공')sources=[[.22,y],[.36,y],[.5,y],[.64,y],[.78,y]];
 sources.forEach(([nx,ny],j)=>{
  const x=nx*1400,yy=ny*788,c=colors[j%colors.length],pulse=.74+.20*Math.sin(t*2.2+j);
  glow(x,yy,(multi?100:135)*pulse,c,intensity*.72);
  glow(x,yy,34,c,intensity*.8);
  const count=multi?10:25;
  for(let i=0;i<count;i++){
   const ang=(i/count)*Math.PI*2+t*.17+j*.3,ex=700+Math.sin(ang)*590,ey=610+Math.cos(ang)*135;
   flowRay(x,yy,ex,ey,c,intensity*(multi?.43:.31),t,i+j*3);
  }
  for(let i=0;i<14;i++){
   const u=(t*.32+i/14)%1,a=i*2.399+t*.3;
   glow(x+Math.cos(a)*u*150,yy+Math.sin(a)*u*110,8+16*(1-u),c,intensity*.46*(1-u));
  }
 });
 if(setting.surround==='없음')return;
 const participants=seat===0?[[.12,.94],[.88,.94]]:[[.13,.88],[.29,.95],[.71,.95],[.87,.88]];
 participants.forEach(([nx,ny],j)=>{
  const x=nx*1400,y=ny*788,c=colors[j%colors.length],r=70+10*Math.sin(t*1.5+j);
  if(setting.surround==='빛의 구체'){glow(x,y-55,r,c,.35*intensity);ctx.beginPath();ctx.arc(x,y-55,r*.7,0,2*Math.PI);ctx.strokeStyle='rgba('+c+','+(.26*intensity)+')';ctx.lineWidth=2;ctx.stroke()}
  else if(setting.surround==='신성기하학'){
   ctx.save();ctx.translate(x,y-55);ctx.rotate(t*.15);ctx.beginPath();
   for(let k=0;k<=6;k++){const a=k*Math.PI/3;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}
   ctx.closePath();ctx.strokeStyle='rgba('+c+','+(.36*intensity)+')';ctx.lineWidth=2;ctx.stroke();ctx.restore();
  }
  else if(setting.surround==='빛의 기둥'){
   const g=ctx.createLinearGradient(x,y-230,x,y+30);g.addColorStop(0,'rgba('+c+',0)');g.addColorStop(.6,'rgba('+c+','+(.18*intensity)+')');g.addColorStop(1,'rgba('+c+',0)');ctx.fillStyle=g;ctx.fillRect(x-34,y-230,68,260);
  }
  for(let i=0;i<22;i++){
   const u=(t*(setting.surround==='신성한 불꽃'?.8:.48)+i/22)%1,dx=Math.sin(i*3+t*2+u*9)*(25+25*u);
   glow(x+dx,y-u*180,7+14*(1-u),c,intensity*.5*(1-u));
  }
 });
}
function loop(ms){
 const t=ms/1000;ctx.clearRect(0,0,1400,788);
 if(mode==='hall'){
  const clock=$('clock');
  if(clock){
   const before=!preview&&Date.now()<Date.parse(currentProgram?.starts_at),s=Math.max(0,preview?1800-Math.floor((Date.now()-start)/1000):Math.ceil((Date.parse(before?currentProgram?.starts_at:currentProgram?.ends_at)-Date.now())/1000));
   clock.textContent=' · '+(before?'시작까지 ':'')+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  }
  if(effects){const day=preview?previewDay:getDay(currentProgram);if(day==='wed')drawWednesday(t);else if(day==='fri')drawPeace(t);else drawSpecial(t,displayedHallSettings)}
 }
 requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
