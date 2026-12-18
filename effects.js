// Shared canvas renderer. Every hall uses its own original artwork and selected light configuration.
// Source anchors are measured against each artwork, not a fixed screen position.
// Single figures: chest, hands, head and lower torso (normalized image coordinates).
const HALL_ANCHORS={
 'raphael':{chest:[.513,.292],hands:[[.405,.373],[.600,.389]],head:[.505,.185],lower:[.515,.585]},
 'michael':{chest:[.502,.315],hands:[[.498,.382],[.518,.382]],head:[.503,.180],lower:[.5,.606]},
 'gabriel':{chest:[.505,.268],hands:[[.400,.342],[.549,.353]],head:[.503,.147],lower:[.507,.600]},
 'uriel':{chest:[.501,.300],hands:[[.43,.18],[.625,.433]],head:[.501,.183],lower:[.502,.620]},
 'zadkiel':{chest:[.499,.294],hands:[[.345,.361],[.666,.363]],head:[.50,.160],lower:[.502,.575]},
 'metatron':{chest:[.502,.366],hands:[[.390,.406],[.610,.406]],head:[.50,.266],lower:[.50,.562]},
 'avalokiteshvara':{chest:[.502,.315],hands:[[.477,.495],[.523,.495]],head:[.501,.205],lower:[.50,.545]},
 'ksitigarbha':{chest:[.502,.378],hands:[[.393,.365],[.534,.467]],head:[.500,.225],lower:[.508,.595]},
 'manjushri':{chest:[.513,.358],hands:[[.358,.438],[.672,.409]],head:[.515,.232],lower:[.513,.580]},
 'samantabhadra':{chest:[.507,.249],hands:[[.457,.329],[.547,.315]],head:[.507,.143],lower:[.508,.363]},
 'maitreya':{chest:[.505,.355],hands:[[.466,.304],[.562,.497]],head:[.503,.227],lower:[.505,.564]},
 'shakyamuni':{chest:[.501,.388],hands:[[.442,.568],[.533,.533]],head:[.502,.258],lower:[.503,.578]},
 'medicine-buddha':{chest:[.501,.365],hands:[[.414,.524],[.513,.484]],head:[.501,.235],lower:[.503,.540]},
 'amitabha':{chest:[.503,.350],hands:[[.480,.487],[.525,.487]],head:[.502,.219],lower:[.501,.530]},
 'vairocana':{chest:[.503,.340],hands:[[.485,.426],[.525,.426]],head:[.503,.221],lower:[.502,.510]},
 'saint-germain':{chest:[.500,.303],hands:[[.361,.360],[.640,.365]],head:[.502,.187],lower:[.501,.594]},
 'jesus':{chest:[.500,.463],hands:[[.345,.585],[.653,.585]],head:[.500,.323],lower:[.501,.664]},
 'kuthumi':{chest:[.499,.423],hands:[[.471,.669],[.529,.669]],head:[.498,.240],lower:[.501,.675]},
 'serapis-bey':{chest:[.502,.265],hands:[[.411,.277],[.640,.335]],head:[.502,.138],lower:[.50,.625]},
 'padmasambhava':{chest:[.502,.353],hands:[[.432,.492],[.529,.477]],head:[.503,.211],lower:[.501,.563]},
 'arcturian-master':{chest:[.502,.400],hands:[[.350,.594],[.650,.594]],head:[.501,.254],lower:[.502,.622]},
 'central-crystal':{chest:[.500,.459],hands:[[.500,.459]],head:[.50,.215],lower:[.50,.601]},
 // Groups: one anchor per visible main being, each aligned to the artwork.
 'arcturian-team':{group:[[.243,.378],[.344,.360],[.500,.382],[.653,.360],[.756,.378]],hands:[[.242,.473],[.342,.473],[.385,.468],[.613,.468],[.656,.473],[.755,.473]]},
 'pleiadian-team':{group:[[.125,.586],[.313,.548],[.500,.482],[.709,.545],[.870,.577]],hands:[[.190,.694],[.311,.676],[.500,.638],[.711,.666],[.811,.687]]},
 'sirian-team':{group:[[.115,.518],[.244,.489],[.500,.495],[.738,.503],[.882,.493]],hands:[[.210,.651],[.300,.607],[.406,.596],[.596,.596],[.700,.607],[.790,.651]]},
 'tara-21':{group:[[.164,.496],[.324,.504],[.500,.498],[.684,.502],[.839,.510]],hands:[[.150,.568],[.308,.576],[.480,.570],[.663,.575],[.825,.577]]}
};

const VIEW_ORIGIN=[.5,.40];
let hallViewKey='',hallZoom=1,rearAudience=null,mondayAudience=[];
const landscapeHall=window.matchMedia('(orientation:landscape)');
function fillsHallScreen(){return landscapeHall.matches&&(document.fullscreenElement===hallView||hallView.classList.contains('expanded-hall'));}
function syncHallView(day){
 const key=day?day+':'+seat:'';
 if(key===hallViewKey)return;
 hallViewKey=key;
 if(!day){
  hallZoom=1;photo.style.removeProperty('transform');photo.style.removeProperty('transform-origin');photo.style.removeProperty('transition');
  if(rearAudience)rearAudience.hidden=true;
  mondayAudience.forEach(img=>img.hidden=true);
  return;
 }
 // Forward seats frame the being closer. Rear seats retain the full artwork.
 hallZoom=(day==='wed'?[1.06,1.15,1]:day==='fri'?[1.25,1.12,1]:[1.48,1.15,1])[seat]||1;
 photo.style.transformOrigin='50% 40%';photo.style.transition='none';photo.style.transform='scale('+hallZoom+')';
 // Wednesday's original rear artwork already includes seated meditators.
 if(!rearAudience){
  rearAudience=document.createElement('img');rearAudience.src='images/meditation-rear.png';
  rearAudience.alt='';rearAudience.setAttribute('aria-hidden','true');rearAudience.hidden=true;
  rearAudience.className='rear-audience';
  stage.insertBefore(rearAudience,cv);
 }
 // Middle seats have a smaller, more distant row of meditators; rear seats
 // have the full foreground row. Front seats remain unobstructed.
 rearAudience.hidden=seat===0||day==='wed'||day==='mon';
 rearAudience.style.transformOrigin='50% 100%';
 rearAudience.style.transform=seat===1?'scale(.64)':'scale(1)';
 rearAudience.style.opacity=seat===1?'.92':'.96';
 if(day==='mon'&&seat!==0&&!mondayAudience.length){
  mondayAudience=['left','right'].map(side=>{
   const img=document.createElement('img');img.src='images/monday-audience-v1.webp';img.alt='';img.setAttribute('aria-hidden','true');img.className='rear-audience';
   img.style.clipPath=side==='left'?'inset(0 50% 0 0)':'inset(0 0 0 50%)';
   stage.insertBefore(img,cv);return img;
  });
 }
 mondayAudience.forEach(img=>img.hidden=day!=='mon'||seat===0);
 positionRearAudience();
}
function artworkBounds(){
 const width=stage.clientWidth||1400,height=stage.clientHeight||788;
 const ratio=(photo.naturalWidth&&photo.naturalHeight)?photo.naturalWidth/photo.naturalHeight:16/9;
 const artWidth=(fillsHallScreen()?Math.max:Math.min)(width,height*ratio),artHeight=artWidth/ratio;
 return {width,height,artWidth,artHeight,left:(width-artWidth)/2,top:(height-artHeight)/2};
}
function audienceBounds(){
 const bounds=artworkBounds();
 if(fillsHallScreen())bounds.top=bounds.height-bounds.artHeight;
 return bounds;
}
function mondayAudienceGeometry(){
 const b=artworkBounds(),left=Math.max(0,b.left),right=Math.min(b.width,b.left+b.artWidth),bottom=Math.min(b.height,b.top+b.artHeight);
 const scale=seat===1?.57:.49,ratio=1672/941;
 const width=Math.min((right-left)*scale,b.artHeight*ratio*scale),height=width/ratio;
 return {left,right,bottom,width,height,stageWidth:b.width,stageHeight:b.height};
}
function mondayAudiencePoint(nx,ny){
 const b=mondayAudienceGeometry(),x=(nx<.5?b.left:b.right-b.width)+nx*b.width,y=b.bottom-b.height+ny*b.height;
 return [x/b.stageWidth*1400,y/b.stageHeight*788];
}
function positionRearAudience(){
 if(rearAudience&&!rearAudience.hidden){
  const {left,top,artWidth,artHeight}=audienceBounds();
  Object.assign(rearAudience.style,{left:left+'px',top:top+'px',width:artWidth+'px',height:artHeight+'px'});
 }
 if(mondayAudience.length&&!mondayAudience[0].hidden){
  const b=mondayAudienceGeometry();
  mondayAudience.forEach((img,i)=>Object.assign(img.style,{left:(i?b.right-b.width:b.left)+'px',top:(b.bottom-b.height)+'px',width:b.width+'px',height:b.height+'px'}));
 }
}
new ResizeObserver(positionRearAudience).observe(stage);
photo.addEventListener('load',positionRearAudience);
// Map image-normalized points through letterboxing or cropping and seat zoom into canvas coordinates.
function artPoint(nx,ny){
 const {width,height,artWidth,artHeight,left,top}=artworkBounds();
 const x=(left+nx*artWidth)/width,y=(top+ny*artHeight)/height;
 return [(VIEW_ORIGIN[0]+(x-VIEW_ORIGIN[0])*hallZoom)*1400,(VIEW_ORIGIN[1]+(y-VIEW_ORIGIN[1])*hallZoom)*788];
}
function specialSources(setting){
 const a=HALL_ANCHORS[setting.hall.id]||{chest:[.5,.36],hands:[[.39,.52],[.61,.52]],head:[.5,.22],lower:[.5,.58]};
 if(setting.effect==='중앙 수정체')return [[.5,.46]];
 if(a.group){
  if(setting.effect==='양손')return a.hands;
  if(setting.effect==='상공')return a.group.map(([x,y])=>[x,Math.max(.11,y-.22)]);
  if(setting.effect==='전신')return a.group.flatMap(([x,y])=>[[x,Math.max(.10,y-.09)],[x,y+.06]]);
  return a.group;
 }
 if(setting.effect==='양손')return a.hands;
 if(setting.effect==='전신')return [a.head,a.chest,a.lower];
 if(setting.effect==='상공')return [[a.head[0],Math.max(.08,a.head[1]-.12)]];
 return [a.chest];
}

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
// Wednesday's two paintings have different brazier sizes and lip heights.
// Paint the moving fire in artwork space so the flame stays seated in the bowl
// when changing seats, rotating a phone or entering full screen.
const WED_FIRE={front:{x:.498,y:.499,w:.205,h:.38},rear:{x:.500,y:.477,w:.175,h:.36}};
const fireMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let wedFireCanvas=null,wedFireContext=null,wedFireFrame=null,wedFireTime=-Infinity;
const fireClamp=v=>Math.max(0,Math.min(1,v));
const fireSmooth=v=>{v=fireClamp(v);return v*v*(3-2*v)};
function drawWednesdayFire(t){
 const a=seat===0?WED_FIRE.front:WED_FIRE.rear;
 const [x,y]=artPoint(a.x,a.y),[left,top]=artPoint(a.x-a.w/2,a.y-a.h),[right]=artPoint(a.x+a.w/2,a.y);
 const width=right-left,height=y-top;
 if(width<=0||height<=0)return;
 if(!wedFireCanvas){
  wedFireCanvas=document.createElement('canvas');wedFireCanvas.width=104;wedFireCanvas.height=176;
  wedFireContext=wedFireCanvas.getContext('2d');
  if(!wedFireContext){wedFireCanvas=null;return;}
  wedFireFrame=wedFireContext.createImageData(104,176);
 }
 // A gently turbulent flame with independent tongues, rising folds and a
 // white-violet core. Generate only at ~30fps, then smoothly scale to the art.
 const time=fireMotion.matches?2:t;
 if(Math.abs(time-wedFireTime)>=.032){
  wedFireTime=time;
  const W=104,H=176,d=wedFireFrame.data;
  const tongues=[
   [0,.90,.29,0,0],[-.24,.70,.26,-.19,1.8],[.24,.74,.25,.17,3.3],
   [-.43,.42,.19,-.09,5.1],[.42,.46,.18,.09,7.2]
  ];
  for(let iy=0;iy<H;iy++){
   const v=1-iy/(H-1);
   const fields=tongues.map(([base,crown,breadth,fan,phase])=>{
    const h=crown+.10*Math.sin(time*4.5+phase)+.065*Math.cos(time*7.3+phase*1.7);
    const u=v/h, taper=Math.pow(Math.max(0,1-u),.63);
    const center=base+fan*v+v*(.20*Math.sin(v*11-time*5.3+phase)+.075*Math.cos(v*24-time*8+phase));
    return [center,.014+breadth*taper,(h-v)*15];
   });
   const drift=v*.045*Math.sin(v*43-time*10);
   const rise=Math.sin(v*34-time*12);
   for(let ix=0;ix<W;ix++){
    const q=ix/(W-1)*2-1;
    const ripple=Math.sin(q*15+v*22-time*7+rise*.95);
    const warp=drift+ripple*(.014+v*.042);
    let body=-1;
    for(const [center,breadth,tip] of fields)body=Math.max(body,Math.min(tip,1-Math.abs((q-center+warp)/breadth)));
    const fold=ripple*(.06+.13*v);
    const edge=fireSmooth((body+fold+.10)*2.4)*fireSmooth(v*36);
    const hot=fireSmooth((body+fold-.20)*1.65)*(1-.48*v);
    const heat=fireClamp(hot*(.77+.16*rise+.15*ripple));
    const p=(iy*W+ix)*4;
    d[p]=112+143*heat+33*edge;
    d[p+1]=27+213*heat;
    d[p+2]=220+35*heat;
    d[p+3]=edge*(171+80*hot)*(.94-.18*v);
   }
  }
  wedFireContext.putImageData(wedFireFrame,0,0);
 }
 ctx.save();
 // Soft violet radiance at the bowl, with upward wisps and escaping sparks.
 glow(x,y-height*.18,width*.45,'223,95,255',.18+.045*Math.sin(time*4));
 ctx.drawImage(wedFireCanvas,left,top,width,height);
 for(let i=0;i<19;i++){
  const u=(time*(.21+(i%4)*.075)+i*.381966)%1;
  const dx=Math.sin(i*8.7+u*4+time*.9)*width*(.10+.27*u);
  const px=x+dx,py=y-height*(.10+.94*u);
  const alpha=Math.sin(Math.PI*u)*(.55+.15*Math.sin(i*2+time*4));
  glow(px,py,Math.max(2,width*(.012+.012*(1-u))),i%3?'213,113,255':'255,236,255',alpha);
 }
 ctx.restore();
}

function drawWednesday(t){
 const sources=seat===0?[[.30,.41],[.71,.41]]:[[.350,.449],[.690,.445]];
 sources.forEach(([x,y],j)=>{
  [x,y]=artPoint(x,y);const c=j?'220,45,190':'192,170,255';
  glow(x,y,90,c,.8);
  for(let i=0;i<28;i++){
   const u=(t*.38+i/28)%1,angle=i*2.399+t*.25,ex=x+(700-x)*u+Math.cos(angle)*380*u,ey=y+u*440+Math.sin(angle)*85*u;
   ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.sin(angle)*130,y+90,ex,ey);ctx.strokeStyle='rgba('+c+','+(.16*(1-u))+')';ctx.lineWidth=2+6*(1-u);ctx.stroke();glow(ex,ey,14+25*u,c,.5*(1-u));
  }
 });
 const pts=seat===0?[[.12,.97],[.88,.97]]:[[.06,.87],[.21,.82],[.31,.74],[.66,.76],[.83,.87],[.94,.81]];
 pts.forEach(([x,y])=>{
  [x,y]=artPoint(x,y);
  for(let i=0;i<24;i++){
   const u=(t*.7+i/24)%1,dx=Math.sin(i*4+t*2+u*7)*(25+25*(1-u)),dy=-u*155;
   glow(x+dx,y+dy,24*(1-u)+9,i%2?'183,64,255':'238,133,255',.48*(1-u));
  }
 });
 drawWednesdayFire(t);
}
function drawPeace(t){
 const [x,y]=artPoint(.5,.5),c='255,224,150';glow(x,y,320,'112,166,255',.19);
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
 const colors=multi?['#4b9bff','#fff9df','#67f9a3','#ff5f7a','#ffd678'].map(rgb):[rgb(setting.color)];
 const sources=specialSources(setting);
 sources.forEach(([nx,ny],j)=>{
  const [x,yy]=artPoint(nx,ny),colorIndex=multi&&setting.effect==='전신'?Math.floor(j/2):j,c=colors[colorIndex%colors.length],pulse=.74+.20*Math.sin(t*2.2+j);
  glow(x,yy,(multi?100:135)*pulse,c,intensity*.72);
  glow(x,yy,34,c,intensity*.8);
  const count=sources.length>5?7:multi?10:sources.length>2?11:25;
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
 const participants=seat===0?[[.12,.94],[.88,.94]]:[[.12,.79],[.23,.75],[.31,.72],[.69,.72],[.77,.75],[.88,.79]];
 participants.forEach(([nx,ny],j)=>{
  const [x,y]=seat===0?[nx*1400,ny*788]:mondayAudiencePoint(nx,ny);
  const c=colors[j%colors.length],r=70+10*Math.sin(t*1.5+j);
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
 const day=mode==='hall'?(preview?previewDay:getDay(currentProgram)):null;syncHallView(day);
 if(mode==='hall'){
  const clock=$('clock');
  if(clock){
   const before=!preview&&Date.now()<Date.parse(currentProgram?.starts_at),s=Math.max(0,preview?1800-Math.floor((Date.now()-start)/1000):Math.ceil((Date.parse(before?currentProgram?.starts_at:currentProgram?.ends_at)-Date.now())/1000));
   clock.textContent=' · '+(before?'시작까지 ':'')+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  }
  if(effects){if(day==='wed')drawWednesday(t);else if(day==='fri')drawPeace(t);else drawSpecial(t,displayedHallSettings)}
 }
 requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
