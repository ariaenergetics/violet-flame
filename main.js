'use strict';
const $=id=>document.getElementById(id), photo=$('photo'), stage=$('stage'), panel=$('panel'), cv=$('fx'), ctx=cv.getContext('2d');
cv.width=1400;cv.height=788;
const images=['','images/center-1.jpg','images/center-2.jpg','images/center-3.jpg','images/center-4.jpg'];
let mode='home',preview=true,seat=0,start=0,effects=true,transition=0,currentProgram=null;
let memberChecking=true;
let client=null,user=null,profile=null,programs=[],comments=[],channel=null,heartbeat=0,liveRefresh=0,joining=false;
let displayedHallSettings=null,previewProgram=null;
const hallView=$('hall-view'),seatControls=$('seat-controls'),seatToggle=$('seat-toggle');
let seatButtons=[],panelEffectToggle,fullscreenEffectToggle,seatHideTimer,seatSwitching=false,hallVersion=0,presenceWrite=Promise.resolve();
const seatNames=['앞좌석','중간좌석','뒤쪽좌석'];
let selectedDay='mon',previewDay='wed',landing=true,staffAllowed=false,needsPassword=false,loadingPrograms=true,cardScheduleKey='';
const scheduleTabs=[['mon','월요일 특별명상'],['wed','수요일 정화명상'],['fri','금요일 평화명상']];
const cardInfo={fri:{day:'FRIDAY · 금요일',title:'지구 평화명상',img:'images/friday-card.jpg'},mon:{day:'MONDAY · 월요일',title:'특별 단체 세션',img:'images/monday-card.jpg'},wed:{day:'WEDNESDAY · 수요일',title:'바이올렛 불꽃 카르마 정화명상',img:'images/center-3.jpg'}};
const labels=Object.fromEntries(scheduleTabs);
const peaceMeditationUrl='https://violetkorea.com/earth-peace';
const detailTitles={mon:'관리자 지정 특별세션',wed:'바이올렛 불꽃 카르마 정화명상',fri:'지구 평화명상'};
function getDay(p){if(p?.weekly_slot)return p.weekly_slot;const day=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',weekday:'short'}).format(new Date(p.starts_at));return ({Mon:'mon',Wed:'wed',Fri:'fri'})[day]||'other'}
function nicknameLink(n,extra=''){if(profile?.nickname===n)return node('span',n+extra);const a=node('a',n+extra,'nickname-link');a.href='mail.html?to='+encodeURIComponent(n);a.target='_blank';a.rel='noopener';a.title=n+'님에게 쪽지 보내기';return a}
function nextForDay(day){return programs.filter(p=>getDay(p)===day&&Date.parse(p.ends_at)>Date.now()).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at))[0]}
function upcomingTabs(){return [...scheduleTabs].sort(([a],[b])=>{const pa=nextForDay(a),pb=nextForDay(b);return (pa?Date.parse(pa.starts_at):Infinity)-(pb?Date.parse(pb.starts_at):Infinity)||0})}
function filteredPrograms(){const p=nextForDay(selectedDay);return p?[p]:[]}
function duration(ms){const sec=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(sec/86400),h=Math.floor(sec%86400/3600),m=Math.floor(sec%3600/60),t=sec%60;return (d?d+'일 ':'')+String(h).padStart(2,'0')+'시간 '+String(m).padStart(2,'0')+'분 '+String(t).padStart(2,'0')+'초'}
function countdown(p){if(!p)return loadingPrograms?'일정을 확인하는 중입니다.':'다음 일정 준비 중';const now=Date.now(),door=Date.parse(p.doors_at),begin=Date.parse(p.starts_at),end=Date.parse(p.ends_at);if(now<door)return '입장까지 '+duration(door-now);if(now<begin)return '입장 가능 · 시작까지 '+duration(begin-now);if(now<end)return '명상 진행 중 · 종료까지 '+duration(end-now);return '명상 종료';}
function updateCountdowns(){if(mode==='home'&&landing&&scheduleTabs.map(([day])=>nextForDay(day)?.id||'').join('|')!==cardScheduleKey)renderCards();for(const [day] of scheduleTabs){const e=$('count-'+day);if(e)e.textContent=countdown(nextForDay(day))}const d=$('detail-countdown');if(d)d.textContent=countdown(nextForDay(selectedDay))}
function renderCards(){
 const root=$('day-cards');root.replaceChildren();cardScheduleKey=scheduleTabs.map(([day])=>nextForDay(day)?.id||'').join('|');
 if(!profile){
  const gate=node('div',undefined,'box');gate.style.gridColumn='1 / -1';gate.style.textAlign='center';
  gate.append(node('h2',memberChecking?'회원 정보를 확인 중입니다.':'회원 전용 명상 공간'));
  if(!memberChecking){gate.append(node('p','로그인하셔야 이용하실 수 있습니다.'),button('로그인',()=>openAuth('login')),button('간편가입',()=>openAuth('register'),'secondary'));}
  root.append(gate);return;
 }
 for(const [day,label] of upcomingTabs()){
  const c=cardInfo[day],p=nextForDay(day),card=button('',()=>showDay(day),'day-card card-'+day);
  const img=node('img');img.src=day==='mon'?(hallSettings(p)?.hall.image||c.img):c.img;img.alt='';img.decoding='async';
  const body=node('div',undefined,'card-copy'),labelEl=node('span',c.day,'card-day'),title=node('h2',c.title);
  body.append(labelEl,title);
  if(day==='mon')body.append(node('p',hallSettings(p)?p.title:'세션 설정 진행 중입니다.','session-title'));
  body.append(node('p',p?fmt(p.starts_at)+' ~ 21:30 · 한국 시간':'매주 '+(day==='fri'?'금요일':day==='mon'?'월요일':'수요일')+' 21:00~21:30','card-time'),node('p','입장 시작 20:40','door-time'));
  const count=node('div',countdown(p),'countdown');count.id='count-'+day;
  body.append(count,node('span',day==='mon'?'세션 안내  →':'명상홀 입장  →','card-action'));card.append(img,body);root.append(card);
 }
}
function setStageCompact(compact){stage.style.maxHeight=compact?'min(43vh, 420px)':'';stage.style.maxWidth=compact?'900px':'';stage.style.marginInline=compact?'auto':'';}
function showDay(day){
 if(!profile){msg('로그인하셔야 이용하실 수 있습니다.');openAuth('login');return}
 if(day==='fri'){location.href=peaceMeditationUrl;return}
 setStageCompact(true);
 selectedDay=day;landing=false;mode='home';preview=true;msg();$('landing').hidden=true;stage.hidden=true;panel.hidden=false;$('tag').textContent=labels[day];$('people').hidden=true;renderDetail();renderCommunity();
 window.scrollTo({top:0,behavior:'smooth'});
}
function renderDetail(){
 // Keep the common entrance artwork for the actual journey only.
 stage.hidden=true;panel.hidden=true;
 panel.replaceChildren();
}

const fmt=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t));
function node(type,text,cls){const e=document.createElement(type);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function button(text,fn,cls){const b=node('button',text,cls);b.type='button';b.addEventListener('click',fn);return b}
function msg(text=''){$('message').textContent=text}
function check(result){if(result.error)throw Error(result.error.message);return result.data}
async function callMember(action,payload={},token){
 const r=await fetch('/api/member',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action,...payload})});
 let data;try{data=await r.json()}catch{throw Error('회원 인증 서버가 아직 배포되지 않았습니다.')}
 if(!r.ok)throw Error(data.error||'다시 시도해 주세요.');return data;
}
const mainSite='https://violetkorea.com', linkedSessionKey='vf-website-member';
function websiteAccount(action,fields={}){
 return new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe');
  frame.hidden=true;frame.title='홈페이지 회원 연결';frame.src=mainSite+'/meditation-connection';
  const finish=(error,result)=>{clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();error?reject(error):resolve(result);};
  function receive(event){
   if(event.origin!==mainSite||event.source!==frame.contentWindow)return;
   if(event.data?.type==='meditation-account-ready')frame.contentWindow.postMessage({type:'meditation-account-request',action,...fields},mainSite);
   if(event.data?.type==='meditation-account-result')finish(event.data.error?Error('회원 연결 실패'):null,event.data.result);
  }
  const timer=setTimeout(()=>finish(Error('회원 연결 시간 초과')),8000);
  window.addEventListener('message',receive);
  document.body.append(frame);
 });
}
function linkedMember(){try{return localStorage.getItem(linkedSessionKey)}catch{return null}}
function markLinkedMember(id){try{if(id)localStorage.setItem(linkedSessionKey,id);else localStorage.removeItem(linkedSessionKey)}catch{}}
async function syncWebsiteAccount(){
 if(location.origin!=='https://meditation.violetkorea.com')return;
 const status=await websiteAccount('check');
 if(!status?.signedIn){
  if(user&&linkedMember()===user.id){check(await client.auth.signOut({scope:'local'}));user=null;}
  markLinkedMember(null);return;
 }
 if(user?.id!==status.userId){
  const result=await callMember('website-session',{ticket:status.ticket});
  const signedIn=check(await client.auth.setSession(result.session)).user;
  if(signedIn?.id!==status.userId){await client.auth.signOut({scope:'local'});throw Error('회원 계정이 일치하지 않습니다.')}
  user=signedIn;
 }
 markLinkedMember(user.id);
}
function openAuth(kind){
 const dialog=$('auth-dialog'),form=$('auth-form'),title=$('auth-title'),status=$('auth-status');
 form.replaceChildren();status.textContent='';title.textContent=kind==='register'?'간편가입':kind==='upgrade'?'비밀번호 설정':'로그인';
 let checked='',busy=false,checkBtn;
 const nick=node('input');nick.name='nickname';nick.placeholder='닉네임';nick.autocomplete='username';nick.maxLength=24;nick.minLength=2;nick.required=true;nick.id='auth-nickname';
 const pass=node('input');pass.type='password';pass.name='password';pass.id='auth-password';pass.placeholder=kind==='login'?'비밀번호':'비밀번호 (최소 8자)';pass.autocomplete=kind==='login'?'current-password':'new-password';pass.required=true;
 const confirmPass=node('input');confirmPass.id='auth-confirm';confirmPass.type='password';confirmPass.placeholder='비밀번호 다시 입력';confirmPass.autocomplete='new-password';confirmPass.required=true;
 function field(text,input){const l=node('label',text);l.htmlFor=input.id;form.append(l,input)}
 if(kind!=='upgrade'){
  field('닉네임',nick);
  if(kind==='register'){
   checkBtn=button('닉네임 중복 확인',async()=>{
    if(busy)return;const n=nick.value.trim();if(n.length<2||n.length>24){status.textContent='닉네임은 2~24자로 입력하세요.';return}
    busy=true;checkBtn.disabled=true;submit.disabled=true;status.textContent='중복 확인 중…';
    try{const d=await callMember('available',{nickname:n});if(nick.value.trim()!==n){checked='';status.textContent='닉네임을 다시 확인해 주세요.'}else{checked=d.available?n:'';status.textContent=d.available?'사용 가능한 닉네임입니다.':'이미 사용 중인 닉네임입니다.';if(d.available)pass.focus()}}
    catch(e){checked='';status.textContent=e.message}finally{busy=false;checkBtn.disabled=false;submit.disabled=checked!==nick.value.trim()||!checked}
   },'secondary');
   form.append(checkBtn);nick.addEventListener('input',()=>{checked='';status.textContent='';submit.disabled=true})
  }
 }else form.append(node('p',profile.nickname+'님, 기존 계정을 유지하면서 비밀번호를 설정합니다.'));
 field('비밀번호',pass);if(kind!=='login')field('비밀번호 확인',confirmPass);
 const submit=node('button',kind==='register'?'가입하기':kind==='upgrade'?'비밀번호 저장':'로그인');submit.type='submit';submit.disabled=kind==='register';form.append(submit);
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;const name=nick.value.trim();
  if(kind==='register'&&(!checked||checked!==name)){status.textContent='닉네임 중복 확인을 먼저 해주세요.';return}
  if(kind!=='login'&&(pass.value.length<8||new TextEncoder().encode(pass.value).length>72)){status.textContent='비밀번호는 최소 8자, 최대 72바이트입니다.';return}
  if(kind!=='login'&&pass.value!==confirmPass.value){status.textContent='비밀번호가 일치하지 않습니다.';return}
  busy=true;submit.disabled=true;if(checkBtn)checkBtn.disabled=true;$('auth-close').disabled=true;status.textContent='처리 중…';
  try{
   if(!client)throw Error('서버에 연결되지 않았습니다.');
   const token=kind==='upgrade'?check(await client.auth.getSession()).session?.access_token:null;
   const data=await callMember(kind,{nickname:name,password:pass.value},token);
   if(!data.session){status.textContent='비밀번호 저장 완료. 닉네임과 비밀번호로 로그인해 주세요.'; if(kind==='upgrade')await loadProfile();dialog.close();openAuth('login');$('auth-status').textContent='저장되었습니다. 다시 로그인해 주세요.';return}
   user=check(await client.auth.setSession(data.session)).user;await loadProfile();
   if(location.origin==='https://meditation.violetkorea.com'&&profile){try{await websiteAccount('login',{token:data.session.access_token,nickname:profile.nickname});markLinkedMember(user.id)}catch{markLinkedMember(null)}}
   await loadCommunity();dialog.close();msg(kind==='register'?'가입이 완료되었습니다.':kind==='upgrade'?'비밀번호 설정 완료.':'로그인되었습니다.');
  }catch(e){status.textContent=e.message}
  finally{busy=false;submit.disabled=kind==='register'&&(!checked||checked!==nick.value.trim());if(checkBtn)checkBtn.disabled=false;$('auth-close').disabled=false}
 };
 $('auth-close').onclick=()=>{if(!busy)dialog.close()};dialog.oncancel=e=>{if(busy)e.preventDefault()};dialog.onclose=()=>{pass.value='';confirmPass.value=''};
 if(!dialog.open)dialog.showModal();(kind==='upgrade'?pass:nick).focus();
}
function renderMember(){
 const root=$('member');root.replaceChildren();
 if(memberChecking){root.append(node('span','회원 확인 중…'));return}
 if(profile){
  root.append(node('span',profile.nickname+'님'),button('쪽지함',()=>location.href='mail.html','secondary'),button('내 공간',()=>msg('내 닉네임: '+profile.nickname+' · '+(needsPassword?'기존 회원은 비밀번호를 설정해 주세요.':'닉네임과 비밀번호로 다시 로그인할 수 있습니다. 비밀번호를 안전하게 보관해 주세요.')),'secondary'));
  if(needsPassword){root.append(button('비밀번호 설정',()=>openAuth('upgrade')))}
  else root.append(button('로그아웃',async()=>{try{home();const previousId=user?.id;
   if(previousId&&location.origin==='https://meditation.violetkorea.com')await websiteAccount('logout',{userId:previousId}).catch(()=>{});
   check(await client.auth.signOut({scope:'local'}));markLinkedMember(null);user=profile=null;staffAllowed=false;needsPassword=false;renderMember();await loadCommunity();msg('로그아웃했습니다.')}catch(e){msg(e.message)}},'secondary'));
  if(staffAllowed)root.append(button('관리자',()=>location.href='/admin?mode=staff'));return
 }
 root.append(button('간편가입',()=>openAuth('register')),button('로그인',()=>openAuth('login'),'secondary'));
}
async function loadProfile(){
 profile=null;staffAllowed=false;needsPassword=false;
 if(user){
  profile=check(await client.from('vf_profiles').select('user_id,nickname,role').eq('user_id',user.id).maybeSingle());
  needsPassword=!!(profile&&user.is_anonymous);
  if(profile?.role==='staff'){const r=await client.rpc('vf_is_staff');staffAllowed=!r.error&&r.data===true}
 }
 renderMember();
}
async function loadCommunity(){
 if(!client)return;
 if(!profile){programs=[];comments=[];loadingPrograms=false;renderCards();renderCommunity();return}
 const p=await client.from('vf_programs').select('*').eq('is_visible',true).gte('ends_at',new Date().toISOString()).order('starts_at').limit(60);
 loadingPrograms=false;programs=(check(p)||[]).filter(x=>x.is_visible!==false&&['mon','wed','fri'].includes(getDay(x)));
 if(profile){try{comments=check(await client.from('vf_comments').select('id,author_id,author_nickname,body,created_at').order('created_at',{ascending:false}).limit(50))||[]}catch(e){comments=[];console.warn(e.message)}}else comments=[];
 if(landing&&mode==='home')renderCards();else if(mode==='home')renderDetail();renderCommunity();
}
function renderCommunity(){
 const root=$('community');root.replaceChildren();
 // Home only shows meditation choices. Each detail page is a single visual
 // followed by the session information, entry controls and existing comments.
 if(!profile||mode!=='home'||landing){root.hidden=true;return}root.hidden=false;
 root.style.gridTemplateColumns='minmax(0,1fr)';root.style.maxWidth='960px';root.style.marginInline='auto';
 const prog=node('div',undefined,'box session-details');prog.style.textAlign='center';
 const p=nextForDay(selectedDay),day=p?getDay(p):selectedDay;
 const pic=node('img');pic.src=day==='mon'?(hallSettings(p)?.hall.image||cardInfo.mon.img):cardInfo[day].img;
 pic.alt=day==='mon'?(hallSettings(p)?.hall.name||'월요일 특별명상')+' 명상홀':detailTitles[day];
 pic.decoding='async';
 Object.assign(pic.style,{width:'100%',height:'auto',maxWidth:'760px',maxHeight:'min(43vh, 400px)',objectFit:'contain',borderRadius:'12px',display:'block',margin:'0 auto 16px'});
 prog.append(pic,node('h1',labels[day]),node('p',p?.title||detailTitles[day]));
 prog.append(node('p',p?fmt(p.starts_at)+' ~ 21:30 · 정식 입장 20:40부터':'매주 21:00–21:30 · 정식 입장 20:40부터'));
 if(p?.description)prog.append(node('p',p.description));
 const count=node('p',countdown(p),'countdown');count.id='detail-countdown';prog.append(count);
 const actions=node('div');
 Object.assign(actions.style,{display:'flex',justifyContent:'center',flexWrap:'wrap',gap:'6px',marginTop:'12px'});
 const previewButton=button('미리 둘러보기',()=>startPreview(day));
 const admitButton=button('정식 입장',()=>{const current=nextForDay(day);if(!current)return msg('예정된 프로그램이 없습니다.');admit(current)});
 if(day==='mon'&&!hallSettings(p)){
  previewButton.disabled=true;admitButton.disabled=true;
  prog.append(node('p',loadingPrograms?'명상홀 설정을 불러오는 중입니다.':'월요일 특별명상홀 설정 후 입장할 수 있습니다.'));
 }
 actions.append(previewButton,admitButton,button('전체 명상 보기',home,'secondary'));
 prog.append(actions);root.append(prog);renderComments(root);
 // Public notices and advance application controls are intentionally omitted.
}
function renderComments(root){
 const card=node('div',undefined,'box comments-box');card.append(node('h2','명상 나눔 댓글'));
 if(!profile){card.append(node('p','닉네임으로 가입하면 댓글과 쪽지함을 이용할 수 있습니다.'));root.append(card);return}
 const form=node('form'),input=node('textarea');input.placeholder='명상에 대한 생각을 나누어 주세요.';input.setAttribute('aria-label','댓글 내용');input.maxLength=500;input.rows=3;input.required=true;
 const b=node('button','댓글 등록');b.type='submit';form.append(input,b);form.addEventListener('submit',async e=>{e.preventDefault();b.disabled=true;try{check(await client.rpc('vf_post_comment',{p_body:input.value}));input.value='';await loadCommunity();msg('댓글을 등록했습니다.')}catch(e){msg(e.message)}finally{b.disabled=false}});
 card.append(form,node('small','다른 회원의 닉네임을 눌러 쪽지를 보낼 수 있습니다.'));
 if(!comments.length)card.append(node('p','아직 등록된 댓글이 없습니다.'));
 for(const c of comments){const item=node('div',undefined,'item'),head=node('div',undefined,'mail-heading');head.append(nicknameLink(c.author_nickname),node('small',fmt(c.created_at)));if(c.author_id===user?.id)head.append(button('삭제',async()=>{if(!confirm('이 댓글을 삭제하시겠습니까?'))return;try{check(await client.rpc('vf_delete_comment',{p_id:c.id}));await loadCommunity()}catch(e){msg(e.message)}},'secondary'));item.append(head,node('p',c.body));card.append(item)}
 root.append(card);
}
function cleanHall(){
 hallVersion++;seatSwitching=false;
 setSeatControlsVisible(false);seatControls.hidden=true;seatToggle.hidden=true;$('tag').hidden=false;
 if(document.fullscreenElement===hallView||hallView.classList.contains('expanded-hall'))closeHallFullscreen();
 if(heartbeat)clearInterval(heartbeat);if(liveRefresh)clearInterval(liveRefresh);heartbeat=liveRefresh=0;
 if(channel){client?.removeChannel(channel);channel=null}
 if(currentProgram&&!preview&&client)queuePresence('vf_leave',{p_program:currentProgram.id}).catch(e=>console.warn(e.message));
 currentProgram=null;displayedHallSettings=null;previewProgram=null;
}
function home(){
 document.body.classList.remove('preview-mode');
 clearTimeout(transition);if(mode==='hall'||mode==='lobby'||mode==='journey')cleanHall();mode='home';landing=true;preview=true;stage.classList.remove('enter','travel');photo.src=images[4];$('tag').textContent='바이올렛 불꽃';$('people').hidden=true;$('landing').hidden=false;stage.hidden=true;panel.hidden=true;renderCards();renderCommunity();
}
function startPreview(day){
 if(!profile){msg('로그인하셔야 이용하실 수 있습니다.');openAuth('login');return}
 const program=nextForDay(day);
 if(day==='mon'&&!hallSettings(program))return msg(loadingPrograms?'명상홀 설정을 불러오는 중입니다. 잠시 기다려 주세요.':'월요일 특별명상홀 설정 후 입장할 수 있습니다.');
 previewDay=day;previewProgram=program||null;msg();lobby(true);
}
function admit(p){
 if(memberChecking)return msg('회원 정보를 확인하고 있습니다. 잠시 후 다시 입장해 주세요.');
 if(!profile){openAuth('login');return}
 if(getDay(p)==='mon'&&!hallSettings(p))return msg('월요일 특별명상홀 설정 중입니다. 설정 후 입장할 수 있습니다.');
 if(Date.now()<new Date(p.doors_at).getTime()||Date.now()>=new Date(p.ends_at).getTime())return msg('입장 시간: '+fmt(p.doors_at)+' ~ '+fmt(p.ends_at));
 selectedDay=getDay(p);currentProgram=p;msg();lobby(false);
}
function lobby(p){
 if(!profile){home();msg('로그인하셔야 이용하실 수 있습니다.');return}
 // Skip the old entrance building artwork; go directly to the guardian
 // angels' waiting corridor, then choose the seat.
 clearTimeout(transition);setStageCompact(true);preview=p;landing=false;
 document.body.classList.toggle('preview-mode',p);
 $('landing').hidden=true;stage.hidden=false;panel.hidden=false;$('community').hidden=true;
 stage.classList.remove('travel','enter');waiting(p);
}
function waiting(p){
 setStageCompact(true);
 clearTimeout(transition);stage.classList.remove('travel');preview=p;mode='lobby';photo.src=images[4];$('tag').textContent='빛의 대기실';
 panel.replaceChildren(node('h1','수호천사의 환영'),node('p','황금빛 입구를 지나 명상홀로 들어갑니다.'));
 ['앞좌석','중간좌석','뒤쪽좌석'].forEach((t,i)=>panel.append(button(t,()=>enter(i))));panel.append(button('돌아가기',home,'secondary'));
}
async function enter(n){
 if(joining||mode!=='lobby')return;joining=true;seat=n;const entryVersion=hallVersion;try{
  const day=preview?previewDay:getDay(currentProgram);
  if(day==='mon'){
   const setting=hallSettings(preview?previewProgram:currentProgram);
   if(!setting)throw Error('선택한 명상홀 설정을 확인하지 못했습니다. 명상 안내로 돌아가 다시 입장해 주세요.');
   // Decode the configured art before the transition so the waiting corridor
   // can never remain visible as the actual meditation hall.
   const art=new Image();art.src=setting.hall.image;
   try{await art.decode()}catch{throw Error('선택한 명상홀 이미지를 불러오지 못했습니다. 다시 시도해 주세요.')}
   if(mode!=='lobby'||entryVersion!==hallVersion)return;
  }
  if(!preview){
   // Free weekly sessions need no advance application. Register automatically
   // when a member chooses a seat in the allowed formal entry period.
   const id=currentProgram?.id;
   if(!id)throw Error('명상 일정 정보를 확인할 수 없습니다.');
   if(Date.now()<Date.parse(currentProgram.doors_at)||Date.now()>=Date.parse(currentProgram.ends_at))throw Error('정식 입장 시간이 아닙니다.');
   await queuePresence('vf_apply',{p_program:id,p_register:true});
   if(mode!=='lobby'||entryVersion!==hallVersion||currentProgram?.id!==id)return;
   await queuePresence('vf_join',{p_program:id,p_seat:n});
   if(mode!=='lobby'||entryVersion!==hallVersion||currentProgram?.id!==id)return;
  }
  stage.classList.add('enter');panel.replaceChildren(node('p','신성한 빛의 공간으로 이동합니다.'),button('건너뛰기',hall));transition=setTimeout(hall,400);
 }catch(e){if(entryVersion===hallVersion)msg('입장할 수 없습니다: '+e.message)}finally{joining=false}
}
// Serialize attendance updates so a heartbeat cannot overwrite a newer seat.
function queuePresence(action,args){
 const op=presenceWrite.catch(()=>{}).then(async()=>check(await client.rpc(action,args)));
 presenceWrite=op;return op;
}
function setSeatControlsVisible(visible){
 if(!visible&&seatControls.contains(document.activeElement))seatToggle.focus({preventScroll:true});
 seatControls.dataset.visible=String(visible);
 seatToggle.setAttribute('aria-expanded',String(visible));
 clearTimeout(seatHideTimer);
 if(visible)seatHideTimer=setTimeout(()=>{
  if(!seatControls.querySelector(':focus-visible'))setSeatControlsVisible(false);
 },1800);
}
hallView.addEventListener('click',event=>{
 if(mode==='hall'&&!seatControls.contains(event.target))setSeatControlsVisible(true);
});
hallView.addEventListener('pointermove',event=>{
 if(mode==='hall'&&(event.pointerType==='mouse'||seatControls.dataset.visible==='true'))setSeatControlsVisible(true);
});
seatControls.addEventListener('focusout',()=>{
 if(seatControls.dataset.visible==='true')setSeatControlsVisible(true);
});
async function openHallFullscreen(){
 setSeatControlsVisible(true);
 if(hallView.requestFullscreen&&document.fullscreenEnabled){
  try{await hallView.requestFullscreen();setSeatControlsVisible(true);return}catch{}
 }
 hallView.classList.add('expanded-hall');
 document.body.classList.add('hall-expanded');
}
async function closeHallFullscreen(){
 if(document.fullscreenElement===hallView){
  try{await document.exitFullscreen()}catch{msg('전체 화면을 닫지 못했습니다.')}
 }
 hallView.classList.remove('expanded-hall');
 document.body.classList.remove('hall-expanded');
 if(mode==='hall'&&!seatControls.hidden)setSeatControlsVisible(true);
}
document.addEventListener('fullscreenchange',()=>{
 if(mode==='hall'&&!seatControls.hidden)setSeatControlsVisible(true);
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&hallView.classList.contains('expanded-hall'))closeHallFullscreen();
});
function toggleHallEffects(){
 effects=!effects;
 const title=effects?'빛 효과 끄기':'빛 효과 켜기';
 if(panelEffectToggle)panelEffectToggle.textContent=title;
 if(fullscreenEffectToggle)fullscreenEffectToggle.textContent=title;
}
function syncSeatControls(){
 if(!seatButtons.length){
  seatButtons=seatNames.map((name,n)=>button(name,()=>{setSeatControlsVisible(true);switchSeat(n)},'secondary'));
  fullscreenEffectToggle=button('빛 효과 끄기',toggleHallEffects,'secondary fullscreen-action');
  seatControls.append(...seatButtons,fullscreenEffectToggle,button('전체 화면 닫기',closeHallFullscreen,'secondary fullscreen-action'),button('나가기',home,'secondary fullscreen-action'));
 }
 const inHall=mode==='hall';
 seatControls.hidden=!inHall;seatToggle.hidden=!inHall;$('tag').hidden=inHall;
 seatButtons.forEach((b,n)=>{
  b.setAttribute('aria-pressed',String(n===seat));b.disabled=seatSwitching;b.className=n===seat?'':'secondary';
 });
}
function updateHallSeatView(){
 const day=preview?previewDay:getDay(currentProgram);
 const src=day==='wed'?images[seat===0?1:2]:day==='fri'?'images/friday-card.jpg':displayedHallSettings?.hall.image;
 if(!src)throw Error('선택한 명상홀 이미지 설정이 없습니다.');
 if(photo.getAttribute('src')!==src)photo.src=src;
 $('tag').textContent=(preview?'미리 둘러보기':'정식 입장')+' · '+seatNames[seat];
 syncSeatControls();
}
async function switchSeat(n){
 if(mode!=='hall'||seatSwitching||n===seat||!Number.isInteger(n)||n<0||n>2)return;
 const version=hallVersion,programId=currentProgram?.id,wasPreview=preview;
 seatSwitching=true;syncSeatControls();msg();
 try{
  if(!wasPreview){
   if(!programId)throw Error('명상 일정 정보를 확인할 수 없습니다.');
   await queuePresence('vf_join',{p_program:programId,p_seat:n});
  }
  // If the participant exited while waiting, do not alter the new screen.
  if(mode!=='hall'||version!==hallVersion||preview!==wasPreview||(!wasPreview&&currentProgram?.id!==programId))return;
  seat=n;updateHallSeatView();
  if(!wasPreview)showPeople();
 }catch(e){if(mode==='hall'&&version===hallVersion)msg('좌석을 변경하지 못했습니다: '+e.message);}
 finally{if(version===hallVersion){seatSwitching=false;syncSeatControls();}}
}
function hall(){
 if(mode==='hall')return;
 const day=preview?previewDay:getDay(currentProgram),program=preview?previewProgram:currentProgram;
 const setting=day==='mon'?hallSettings(program):null;
 if(day==='mon'&&!setting){home();showDay('mon');msg('선택한 명상홀 설정을 확인하지 못했습니다. 다시 입장해 주세요.');return;}
 clearTimeout(transition);stage.classList.remove('enter');mode='hall';hallVersion++;seatSwitching=false;setStageCompact(false);
 displayedHallSettings=setting;
 updateHallSeatView();
 setSeatControlsVisible(true);
 const people=$('people');people.replaceChildren();people.hidden=preview||program?.attendance_visibility==='none';start=Date.now();effects=true;
 const desc=day==='wed'?'세인트 저메인 · 자드키엘 대천사':day==='fri'?'지구의 평화를 위한 명상':displayedHallSettings?.hall.name||'특별명상홀 준비 중';
 const line=node('p',desc+' '),clock=node('span');clock.id='clock';line.append(clock);
 panelEffectToggle=button('빛 효과 끄기',toggleHallEffects);
 fullscreenEffectToggle.textContent='빛 효과 끄기';
 panel.replaceChildren(node('h1',program?.title||detailTitles[day]),line,panelEffectToggle,button('전체 화면',openHallFullscreen),button('나가기',home,'secondary'));
 if(!preview)startLive();
}
async function showPeople(){
 if(mode!=='hall'||preview||!currentProgram)return;
 const id=currentProgram.id,el=$('people');
 try{
  const data=check(await client.rpc('vf_hall_presence',{p_program:id}));
  if(mode!=='hall'||preview||currentProgram?.id!==id)return;
  el.replaceChildren();el.hidden=data.visibility==='none';
  if(el.hidden)return;
  el.append(node('strong','실시간 참석자 '+Number(data.count||0)+'명'));
  if(data.visibility==='all')for(const r of data.people||[]){const line=node('div');line.append(nicknameLink(r.nickname),node('small',' · '+['앞','중간','뒤'][r.seat]+'좌석'));el.append(line)}
 }catch(e){if(mode==='hall'&&!preview&&currentProgram?.id===id){el.replaceChildren();el.hidden=true}}
}
function startLive(){
 if(channel)client.removeChannel(channel);
 channel=client.channel('vf-hall-'+currentProgram.id).on('postgres_changes',{event:'*',schema:'public',table:'vf_attendance',filter:'program_id=eq.'+currentProgram.id},showPeople).subscribe();
 showPeople();
 heartbeat=setInterval(async()=>{if(!currentProgram||preview||mode!=='hall'||seatSwitching)return;const version=hallVersion;try{await queuePresence('vf_join',{p_program:currentProgram.id,p_seat:seat});}catch(e){if(mode==='hall'&&version===hallVersion){home();msg('정식 명상 입장이 종료되었거나 연결이 끊겼습니다. '+e.message)}}},30000);
 liveRefresh=setInterval(showPeople,10000);
}
window.addEventListener('pagehide',()=>{if(currentProgram&&!preview&&client)client.rpc('vf_leave',{p_program:currentProgram.id})});
(async()=>{home();renderMember();try{if(!window.supabase)throw Error('연결 라이브러리를 불러올 수 없습니다.');client=window.supabase.createClient(VF_URL,VF_PUBLISHABLE_KEY,{auth:{storageKey:'vf-member-session'}});user=check(await client.auth.getSession()).session?.user||null;try{await syncWebsiteAccount()}catch(e){console.warn('홈페이지 회원 연결을 확인하지 못했습니다.')}memberChecking=false;await loadProfile();await loadCommunity();if(mode==='home'&&landing)home();}catch(e){memberChecking=false;loadingPrograms=false;renderCards();if(mode==='home'&&!landing)renderCommunity();msg('서버 설정을 확인해 주세요: '+e.message);renderMember()}})();

setInterval(updateCountdowns,1000);
setInterval(()=>{if(client&&mode==='home'&&!$('auth-dialog').open&&!['TEXTAREA','INPUT'].includes(document.activeElement?.tagName))loadCommunity().catch(e=>console.warn(e.message))},90000);
