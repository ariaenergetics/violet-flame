'use strict';
const $=id=>document.getElementById(id), photo=$('photo'), stage=$('stage'), panel=$('panel'), cv=$('fx'), ctx=cv.getContext('2d');
cv.width=1400;cv.height=788;
const images=Array.from({length:5},(_,i)=>'images/center-'+i+'.jpg');
let mode='home',preview=true,seat=0,start=0,effects=true,transition=0,currentProgram=null;
let client=null,user=null,profile=null,programs=[],notices=[],applications=[],comments=[],channel=null,heartbeat=0,liveRefresh=0,joining=false;
let selectedDay='mon',previewDay='wed';
const scheduleTabs=[['mon','월요일 특별명상'],['wed','수요일 정화명상'],['fri','금요일 평화명상']];
const labels=Object.fromEntries(scheduleTabs);
const detailTitles={mon:'관리자 지정 특별세션',wed:'바이올렛불꽃 정화세션',fri:'지구평화의 밤'};
function getDay(p){if(p?.weekly_slot)return p.weekly_slot;const day=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',weekday:'short'}).format(new Date(p.starts_at));return ({Mon:'mon',Wed:'wed',Fri:'fri'})[day]||'other'}
function nicknameLink(n,extra=''){if(profile?.nickname===n)return node('span',n+extra);const a=node('a',n+extra,'nickname-link');a.href='mail.html?to='+encodeURIComponent(n);a.target='_blank';a.rel='noopener';a.title=n+'님에게 쪽지 보내기';return a}
function filteredPrograms(){return programs.filter(p=>getDay(p)===selectedDay)}
function renderTabs(){const root=$('weekly-tabs');root.replaceChildren();for(const [day,label] of scheduleTabs){const b=button(label,()=>{selectedDay=day;msg();home();$('panel').scrollIntoView({behavior:'smooth',block:'center'})},day===selectedDay?'selected-tab':'secondary');b.setAttribute('aria-pressed',String(day===selectedDay));root.append(b)}}

const fmt=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t));
function node(type,text,cls){const e=document.createElement(type);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function button(text,fn,cls){const b=node('button',text,cls);b.type='button';b.addEventListener('click',fn);return b}
function msg(text=''){$('message').textContent=text}
function check(result){if(result.error)throw Error(result.error.message);return result.data}
function renderMember(){
 const root=$('member');root.replaceChildren();
 if(profile){root.append(node('span',profile.nickname+'님'),button('쪽지함',()=>location.href='mail.html','secondary'),button('회원 정보',()=>msg('이 브라우저에서 회원 정보가 유지됩니다. 브라우저 데이터를 지우거나 기기를 변경하면 닉네임 계정을 복구할 수 없습니다.'),'secondary'));if(profile.role==='staff')root.append(button('관리자',()=>location.href='admin.html?mode=staff'));return}
 const input=node('input');input.placeholder='닉네임 입력 (2~24자)';input.maxLength=24;input.setAttribute('aria-label','닉네임');
 const b=button('간편가입 / 로그인',async()=>{const n=input.value.trim();if(n.length<2||n.length>24)return msg('닉네임은 2~24자로 입력해 주세요.');b.disabled=true;try{
 if(!client)throw Error('서버 연결을 확인해 주세요.');
 if(!user){const data=check(await client.auth.signInAnonymously());user=data.user}
 check(await client.rpc('vf_register',{p_nickname:n}));await loadProfile();await loadCommunity();msg('가입이 완료되었습니다. 다음 방문부터 자동 로그인됩니다.');
 }catch(e){msg(e.message.includes('vf_nickname_unique')?'이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요.':'가입 오류: '+e.message)}finally{b.disabled=false}});
 b.title='처음에는 닉네임으로 가입하고 이후 같은 브라우저에서 자동 로그인됩니다.';root.append(input,b);
}
async function loadProfile(){
 profile=null;
 if(user)profile=check(await client.from('vf_profiles').select('user_id,nickname,role').eq('user_id',user.id).maybeSingle());
 renderMember();
}
async function loadCommunity(){
 if(!client)return;
 const [p,n,a]=await Promise.all([client.from('vf_programs').select('*').eq('is_visible',true).gte('ends_at',new Date().toISOString()).order('starts_at').limit(60),client.from('vf_notices').select('*').order('created_at',{ascending:false}).limit(10),user?client.from('vf_applications').select('program_id,status').eq('user_id',user.id):Promise.resolve({data:[]})]);
 programs=(check(p)||[]).filter(x=>x.is_visible!==false&&['mon','wed','fri'].includes(getDay(x)));notices=check(n)||[];applications=check(a)||[];
 if(profile){try{comments=check(await client.from('vf_comments').select('id,author_id,author_nickname,body,created_at').order('created_at',{ascending:false}).limit(50))||[]}catch(e){comments=[];console.warn(e.message)}}else comments=[];
 renderCommunity();
}
function registered(id){return applications.some(a=>a.program_id===id&&a.status==='registered')}
function renderCommunity(){
 const root=$('community');root.replaceChildren();if(mode!=='home'){root.hidden=true;return} root.hidden=false;
 const prog=node('div',undefined,'box'), notice=node('div',undefined,'box');
 prog.append(node('h2',labels[selectedDay]+' 일정 및 신청'));notice.append(node('h2','공지사항'));
 if(!filteredPrograms().length)prog.append(node('p','예정된 명상이 없습니다.'));
 for(const p of filteredPrograms().slice(0,6)){
 const item=node('div',undefined,'item'); item.append(node('h3',p.title),node('p',fmt(p.starts_at)+' · 한국 시간'),node('p',p.description));
 const applied=registered(p.id);
 item.append(button(applied?'신청 취소':'참석 신청',async()=>{
  if(!profile){msg('상단에서 닉네임으로 간편 가입을 먼저 해주세요.');window.scrollTo({top:0,behavior:'smooth'});return}
  try{check(await client.rpc('vf_apply',{p_program:p.id,p_register:!applied}));await loadCommunity();msg(applied?'신청을 취소했습니다.':'참석 신청이 완료되었습니다.')}catch(e){msg(e.message)}
 },applied?'secondary':''));
 if(applied)item.append(button('정식 입장',()=>admit(p),'secondary'));
 prog.append(item);
 }
 if(!notices.length)notice.append(node('p','등록된 공지사항이 없습니다.'));
 for(const n of notices){const item=node('div',undefined,'item');item.append(node('h3',n.title),node('p',n.body),node('small',fmt(n.created_at)));notice.append(item)}
 root.append(prog,notice);renderComments(root);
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
 if(heartbeat)clearInterval(heartbeat);if(liveRefresh)clearInterval(liveRefresh);heartbeat=liveRefresh=0;
 if(channel){client?.removeChannel(channel);channel=null}
 if(currentProgram&&!preview&&client)client.rpc('vf_leave',{p_program:currentProgram.id}).then(({error})=>{if(error)console.warn(error.message)});
 currentProgram=null;
}
function home(){
 clearTimeout(transition);if(mode==='hall'||mode==='lobby'||mode==='journey')cleanHall();mode='home';preview=true;stage.classList.remove('enter','travel');photo.src=images[0];$('tag').textContent='바이올렛 불꽃';$('people').hidden=true;renderTabs();
 panel.replaceChildren(node('h1',labels[selectedDay]),node('p',(selectedDay==='mon'?'매주 월요일':selectedDay==='wed'?'매주 수요일':'매주 금요일')+' 21:00–21:30 (한국 시간) · 정식 입장 20:40부터'),node('p',filteredPrograms()[0]?.title||detailTitles[selectedDay]),button('미리 둘러보기',()=>{previewDay=selectedDay;lobby(true)}),button('정식 입장',()=>{
 const p=filteredPrograms().find(x=>Date.now()>=new Date(x.doors_at).getTime()&&Date.now()<new Date(x.ends_at).getTime())||filteredPrograms()[0];if(!p)return msg('예정된 프로그램이 없습니다.');admit(p)
 }));renderCommunity();
}
function admit(p){
 if(!profile){msg('먼저 상단에서 닉네임으로 간편 가입을 해주세요.');return}
 if(!registered(p.id)){msg('먼저 해당 명상에 참석 신청을 해주세요.');return}
 if(Date.now()<new Date(p.doors_at).getTime()||Date.now()>=new Date(p.ends_at).getTime())return msg('입장 시간: '+fmt(p.doors_at)+' ~ '+fmt(p.ends_at));
 selectedDay=getDay(p);currentProgram=p;msg();lobby(false);
}
function lobby(p){
 clearTimeout(transition);preview=p;mode='journey';$('community').hidden=true;photo.src=images[0];stage.classList.add('travel');$('tag').textContent='천사들의 환영';
 panel.replaceChildren(node('h1','신성한 빛의 길'),node('p','수호천사들의 안내를 따라 이동합니다.'),button('건너뛰기',()=>waiting(p)),button('돌아가기',home,'secondary'));
 transition=setTimeout(()=>{stage.classList.remove('travel');photo.src=images[4];$('tag').textContent='빛의 복도';requestAnimationFrame(()=>requestAnimationFrame(()=>stage.classList.add('travel')));transition=setTimeout(()=>waiting(p),800)},700);
}
function waiting(p){
 clearTimeout(transition);stage.classList.remove('travel');preview=p;mode='lobby';photo.src=images[4];$('tag').textContent='빛의 대기실';
 panel.replaceChildren(node('h1','수호천사의 환영'),node('p','황금빛 입구를 지나 명상홀로 들어갑니다.'));
 ['앞좌석','중간좌석','뒤쪽좌석'].forEach((t,i)=>panel.append(button(t,()=>enter(i))));panel.append(button('돌아가기',home,'secondary'));
}
async function enter(n){
 if(joining)return;joining=true;seat=n;try{
  if(!preview){check(await client.rpc('vf_join',{p_program:currentProgram.id,p_seat:n}));}
  stage.classList.add('enter');panel.replaceChildren(node('p','신성한 빛의 공간으로 이동합니다.'),button('건너뛰기',hall));transition=setTimeout(hall,400);
 }catch(e){msg('입장할 수 없습니다: '+e.message)}finally{joining=false}
}
function hall(){
 clearTimeout(transition);stage.classList.remove('enter');mode='hall';const day=preview?previewDay:getDay(currentProgram);photo.src=day==='wed'?images[seat===0?1:2]:images[4];$('tag').textContent=(preview?'미리 둘러보기':'정식 입장')+' · '+['앞좌석','중간좌석','뒤쪽좌석'][seat];$('people').hidden=preview;start=Date.now();effects=true;
 const p=node('p',day==='wed'?'세인트 저메인 · 자드키엘 대천사 ':day==='fri'?'지구의 평화를 위한 명상 ':'오늘 지정된 특별명상 '),clock=node('span');clock.id='clock';p.append(clock);
 const toggle=button('빛 효과 끄기',()=>{effects=!effects;toggle.textContent=effects?'빛 효과 끄기':'빛 효과 켜기'});
 panel.replaceChildren(node('h1',preview?detailTitles[day]:(currentProgram?.title||detailTitles[day])),p,toggle,button('전체 화면',()=>stage.requestFullscreen?.().catch(()=>msg('이 기기에서는 전체 화면을 지원하지 않습니다.'))),button('나가기',home,'secondary'));
 if(!preview)startLive();
}
async function showPeople(){
 if(mode!=='hall'||preview||!currentProgram)return;
 const el=$('people');
 try{const rows=check(await client.from('vf_attendance').select('nickname,seat,last_seen').eq('program_id',currentProgram.id).eq('active',true).gte('last_seen',new Date(Date.now()-90000).toISOString()).order('nickname'))||[];
 if(mode!=='hall'||preview)return;el.replaceChildren(node('strong','실시간 참석자 '+rows.length+'명'));for(const r of rows){const line=node('div');line.append(nicknameLink(r.nickname),node('small',' · '+['앞','중간','뒤'][r.seat]+'좌석'));el.append(line)}
 }catch(e){el.textContent='참석자 연결 확인 중'}
}
function startLive(){
 if(channel)client.removeChannel(channel);
 channel=client.channel('vf-hall-'+currentProgram.id).on('postgres_changes',{event:'*',schema:'public',table:'vf_attendance',filter:'program_id=eq.'+currentProgram.id},showPeople).subscribe();
 showPeople();
 heartbeat=setInterval(async()=>{if(!currentProgram||preview)return;try{check(await client.rpc('vf_join',{p_program:currentProgram.id,p_seat:seat}));}catch(e){home();msg('정식 명상 입장이 종료되었거나 연결이 끊겼습니다. '+e.message)}},30000);
 liveRefresh=setInterval(showPeople,10000);
}
window.addEventListener('pagehide',()=>{if(currentProgram&&!preview&&client)client.rpc('vf_leave',{p_program:currentProgram.id})});
(async()=>{home();try{if(!window.supabase)throw Error('연결 라이브러리를 불러올 수 없습니다.');client=window.supabase.createClient(VF_URL,VF_PUBLISHABLE_KEY,{auth:{storageKey:'vf-member-session'}});user=check(await client.auth.getSession()).session?.user||null;await loadProfile();await loadCommunity();if(mode==='home')home();}catch(e){msg('서버 설정을 확인해 주세요: '+e.message);renderMember()}})();
