
'use strict';
const $=id=>document.getElementById(id),content=$('admin-content'),member=$('admin-member');
const staffMode=new URLSearchParams(location.search).get('mode')==='staff';
let client=null,user=null,profile=null,liveTimer=0;
let staffTab='overview',staffMailTab='inbox';
const roles={admin:'최고관리자',staff:'스태프',member:'일반회원'};
const fmtCount=n=>Number(n||0).toLocaleString('ko-KR');
const fmt=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t));

function node(type,text,cls){
 const e=document.createElement(type);
 if(text!==undefined)e.textContent=text;
 if(cls)e.className=cls;
 return e;
}
function button(text,fn,cls){
 const b=node('button',text,cls);
 b.type='button';
 b.addEventListener('click',fn);
 return b;
}
function msg(t=''){$('admin-message').textContent=t}
function check(r){if(r.error)throw Error(r.error.message);return r.data}
function field(form,title,type,placeholder=''){
 const label=node('label',title),input=node(type==='textarea'?'textarea':'input');
 if(type!=='textarea')input.type=type;
 input.placeholder=placeholder;
 input.required=true;
 label.append(document.createElement('br'),input);
 form.append(label);
 return input;
}
function submit(form,label,onSubmit){
 const b=node('button',label);
 b.type='submit';
 form.append(b);
 form.addEventListener('submit',async e=>{
  e.preventDefault();b.disabled=true;
  try{await onSubmit()}catch(e){msg(e.message)}finally{b.disabled=false}
 });
}
function box(title){
 const b=node('section',undefined,'box');
 b.append(node('h2',title));
 return b;
}
function table(headers,rows){
 const wrapper=node('div',undefined,'data'),t=node('table'),thead=node('thead'),tr=node('tr');
 headers.forEach(x=>tr.append(node('th',x)));
 thead.append(tr);t.append(thead);
 const body=node('tbody');
 for(const row of rows){
  const line=node('tr');
  for(const x of row){
   const td=node('td');
   if(x instanceof Node)td.append(x);
   else td.textContent=x==null?'—':String(x);
   line.append(td);
  }
  body.append(line);
 }
 t.append(body);wrapper.append(t);
 return wrapper;
}

async function init(){
 if(liveTimer){clearInterval(liveTimer);liveTimer=0}
 if(!client){
  if(!window.supabase)throw Error('서버 연결 라이브러리 오류');
  client=window.supabase.createClient(VF_URL,VF_PUBLISHABLE_KEY,{auth:{storageKey:staffMode?'vf-member-session':'vf-admin-session'}});
 }
 user=check(await client.auth.getSession()).session?.user||null;
 profile=null;member.replaceChildren();content.replaceChildren();
 document.querySelector('h1').textContent=staffMode?'스태프 관리자':'최고관리자';
 if(!user){
  if(staffMode){
   content.append(node('p','홈페이지에서 지정된 스태프 닉네임으로 로그인하세요.'));
   return;
  }
  login();return;
 }
 profile=check(await client.from('vf_profiles').select('*').eq('user_id',user.id).maybeSingle());
 if(staffMode){
  if(profile?.role!=='staff'){
   content.append(node('p','스태프 권한이 없는 계정입니다.'));
   return;
  }
  member.append(node('span',profile.nickname+'님'),button('쪽지함',()=>location.href='mail.html','secondary'),button('홈페이지',()=>location.href='index.html','secondary'));
  await staffDashboard();return;
 }
 member.append(node('small',user.email||''),button('로그아웃',async()=>{
  try{check(await client.auth.signOut());msg();await init()}catch(e){msg(e.message)}
 },'secondary'));
 if(user.is_anonymous||profile?.role!=='admin'){
  content.append(node('p','최고관리자 권한이 없는 계정입니다.'));
  return;
 }
 member.prepend(node('span',profile.nickname+'님'));
 await adminDashboard();
}

function login(){
 const b=box('최고관리자 로그인'),form=node('form');
 const email=field(form,'이메일','email'),password=field(form,'비밀번호','password');
 password.autocomplete='current-password';
 submit(form,'로그인',async()=>{
  check(await client.auth.signInWithPassword({email:email.value,password:password.value}));
  msg();await init();
 });
 b.append(form);content.append(b);
}

async function adminDashboard(){
 if(!check(await client.rpc('vf_is_admin'))){
  content.append(node('p','최고관리자 권한이 필요합니다.'));return;
 }
 const b=box('스태프 관리자 지정');
 b.append(node('p','일반회원을 스태프로 지정하거나 권한을 회수하세요.'));
 const search=node('input');search.placeholder='닉네임 검색';
 const list=node('div');
 b.append(search,button('새로고침',()=>init().catch(e=>msg(e.message)),'secondary'),list);
 content.append(b);
 const rows=check(await client.from('vf_profiles').select('user_id,nickname,role,created_at').order('created_at',{ascending:false}).limit(1000))||[];
 function render(){
  const n=search.value.trim().toLowerCase();
  const filtered=rows.filter(x=>!n||x.nickname.toLowerCase().includes(n));
  const data=filtered.map(x=>{
   const control=node('div');
   if(x.role==='admin')control.append(node('small','최고관리자'));
   else{
    const grant=x.role!=='staff';
    control.append(button(grant?'스태프 지정':'권한 회수',async()=>{
     if(!confirm(x.nickname+'님의 권한을 변경하시겠습니까?'))return;
     try{
      check(await client.rpc('vf_admin_set_staff',{p_user:x.user_id,p_grant:grant}));
      msg('권한을 변경했습니다.');await init();
     }catch(e){msg(e.message)}
    },grant?'':'secondary'));
   }
   return [x.nickname,roles[x.role],fmt(x.created_at),control];
  });
  list.replaceChildren(node('p','전체 '+rows.length+'명 · 스태프 '+rows.filter(x=>x.role==='staff').length+'명'),table(['닉네임','현재 권한','가입일','권한 지정'],data));
 }
 search.addEventListener('input',render);render();
}

function makeTabNav(){
 const nav=node('nav',undefined,'staff-tabs'),panels=node('div',undefined,'staff-panels'),tabs=[];
 content.append(nav,panels);
 function select(key){
  staffTab=key;
  for(const t of tabs){
   const active=t.key===key;
   t.panel.hidden=!active;
   t.btn.classList.toggle('active',active);
   t.btn.setAttribute('aria-pressed',String(active));
  }
 }
 function add(key,title){
  const panel=node('div',undefined,'staff-section'),btn=button(title,()=>select(key),'staff-tab');
  panels.append(panel);nav.append(btn);
  tabs.push({key,panel,btn});
  return panel;
 }
 return {add,select};
}

function metric(label,value,detail){
 const b=node('div',undefined,'staff-metric');
 b.append(node('span',label),node('strong',fmtCount(value)));
 if(detail)b.append(node('small',detail));
 return b;
}

async function visitDashboard(root,overview){
 const card=box('홈페이지 방문 통계'),picker=node('select');
 for(const days of [7,30,90]){
  const o=node('option','최근 '+days+'일');
  o.value=days;if(days===30)o.selected=true;picker.append(o);
 }
 const results=node('div'),bar=node('div',undefined,'staff-filter');
 bar.append(picker,button('통계 새로고침',()=>refresh(),'secondary'));
 card.append(bar,node('small','한국 시간 기준 · 일별 방문 브라우저 수와 조회수. 설치 이후부터 집계합니다. 실제 사람 수와 다를 수 있습니다.'),results);
 root.append(card);
 async function refresh(){
  results.replaceChildren(node('p','집계 중…'));
  try{
   const rows=check(await client.rpc('vf_staff_visit_stats',{p_days:Number(picker.value)}))||[];
   const today=rows[0]||{};
   const total=rows.reduce((n,r)=>n+Number(r.visitors||0),0);
   const views=rows.reduce((n,r)=>n+Number(r.page_views||0),0);
   overview.replaceChildren(metric('오늘 방문 브라우저',today.visitors),metric('오늘 홈페이지 조회',today.page_views));
   const stats=node('div',undefined,'staff-metrics');
   stats.append(metric('오늘 방문 브라우저',today.visitors),metric('오늘 조회',today.page_views),metric('기간 일별 방문 합계',total,'중복 방문 포함'),metric('기간 조회 합계',views));
   const max=Math.max(1,...rows.map(r=>Number(r.visitors)));
   const chart=node('div',undefined,'visit-chart');
   for(const r of [...rows].reverse()){
    const col=node('div',undefined,'visit-bar'),fill=node('div',undefined,'visit-bar-fill');
    fill.style.height=Math.max(1,Number(r.visitors)/max*100)+'%';
    col.title=r.day+' · '+fmtCount(r.visitors)+' 브라우저';
    col.append(fill);chart.append(col);
   }
   results.replaceChildren(stats,node('h3','일별 방문 변화'),chart,table(['날짜','방문 브라우저','홈페이지 조회'],rows.map(r=>[r.day,fmtCount(r.visitors),fmtCount(r.page_views)])));
  }catch(e){results.replaceChildren(node('p','방문 통계 연결 오류: '+e.message))}
 }
 picker.addEventListener('change',refresh);await refresh();
}

async function memberDashboard(root,tabs,mailComposer){
 const card=box('전체 회원 관리'),search=node('input');
 search.placeholder='닉네임 검색';
 const list=node('div'),pager=node('div',undefined,'staff-filter');
 let page=0,seq=0;
 const size=50,filter=node('div',undefined,'staff-filter');
 filter.append(search,button('검색',()=>{page=0;load().catch(e=>msg(e.message))},'secondary'),button('새로고침',()=>load().catch(e=>msg(e.message)),'secondary'));
 card.append(filter,list,pager);root.append(card);
 async function load(){
  const serial=++seq;
  let q=client.from('vf_profiles').select('user_id,nickname,role,created_at',{count:'exact'});
  const s=search.value.trim();
  if(s)q=q.ilike('nickname','%'+s+'%');
  const res=await q.order('created_at',{ascending:false}).order('user_id').range(page*size,page*size+size-1);
  if(serial!==seq)return;
  const rows=check(res)||[],count=res.count||0;
  if(!rows.length&&page>0){page--;return load()}
  const data=rows.map(r=>{
   const controls=node('div',undefined,'member-actions');
   if(r.user_id!==user.id)controls.append(button('쪽지 보내기',()=>{tabs.select('mail');mailComposer(r.nickname)},'secondary'));
   if(r.role==='member')controls.append(button('회원 삭제',async()=>{
    const name=prompt(r.nickname+' 회원의 계정과 댓글, 쪽지, 신청, 출석 기록이 영구 삭제됩니다. 복구할 수 없습니다. 삭제하려면 닉네임을 정확히 입력하세요.');
    if(name===null)return;
    if(name!==r.nickname){msg('닉네임이 일치하지 않습니다.');return}
    try{
     check(await client.rpc('vf_staff_delete_member',{p_user:r.user_id,p_confirm:name}));
     msg(r.nickname+' 회원을 삭제했습니다.');await init();
    }catch(e){msg(e.message)}
   },'danger'));
   return [r.nickname,roles[r.role],fmt(r.created_at),controls];
  });
  list.replaceChildren(node('p','검색 결과 '+fmtCount(count)+'명'),table(['닉네임','권한','가입일','관리'],data));
  const prev=button('이전',()=>{page--;load().catch(e=>msg(e.message))},'secondary');
  const next=button('다음',()=>{page++;load().catch(e=>msg(e.message))},'secondary');
  prev.disabled=page===0;next.disabled=(page+1)*size>=count;
  pager.replaceChildren(prev,node('span',(page+1)+' / '+Math.max(1,Math.ceil(count/size))+' 페이지'),next);
 }
 await load();
}

async function staffMail(root){
 const compose=box('쪽지 보내기'),form=node('form');
 const to=field(form,'받는 회원 닉네임','text','닉네임'),body=field(form,'내용','textarea','쪽지 내용');
 to.maxLength=24;to.minLength=2;body.maxLength=2000;body.rows=5;
 const localMsg=node('p',undefined,'local-status');
 submit(form,'쪽지 보내기',async()=>{
  check(await client.rpc('vf_send_message',{p_to:to.value,p_body:body.value}));
  body.value='';staffMailTab='sent';localMsg.textContent='쪽지를 보냈습니다.';await refresh();
 });
 compose.append(form,localMsg);root.append(compose);
 const mailbox=box('쪽지함 관리'),tabs=node('div',undefined,'staff-filter'),list=node('div');
 mailbox.append(tabs,list,node('small','본인이 주고받은 쪽지만 관리할 수 있습니다.'));
 root.append(mailbox);
 function prefill(n){to.value=n;to.focus();compose.scrollIntoView({behavior:'smooth',block:'start'})}
 async function refresh(){
  const current=staffMailTab;
  tabs.replaceChildren(...[['inbox','받은 쪽지'],['sent','보낸 쪽지'],['blocks','차단 관리']].map(([id,text])=>button(text,()=>{staffMailTab=id;refresh()},staffMailTab===id?'':'secondary')),button('새로고침',()=>refresh(),'secondary'));
  list.replaceChildren(node('p','불러오는 중…'));
  try{
   if(current==='blocks'){
    const rows=check(await client.from('vf_message_blocks').select('blocked_nickname,created_at').order('created_at',{ascending:false}).limit(100))||[];
    if(current!==staffMailTab)return;
    list.replaceChildren();
    if(!rows.length)list.append(node('p','차단한 회원이 없습니다.'));
    rows.forEach(r=>{
     const line=node('div',undefined,'item');
     line.append(node('strong',r.blocked_nickname),button('차단 해제',async()=>{
      try{check(await client.rpc('vf_set_message_block',{p_nickname:r.blocked_nickname,p_block:false}));await refresh()}catch(e){msg(e.message)}
     },'secondary'));list.append(line);
    });return;
   }
   const incoming=current==='inbox';
   const rows=check(await client.from('vf_messages').select('id,sender_nickname,receiver_nickname,body,created_at,read_at').eq(incoming?'receiver_id':'sender_id',user.id).order('created_at',{ascending:false}).limit(100))||[];
   if(current!==staffMailTab)return;
   list.replaceChildren();
   if(!rows.length)list.append(node('p','쪽지가 없습니다.'));
   for(const r of rows){
    const who=incoming?r.sender_nickname:r.receiver_nickname;
    const line=node('div',undefined,'item'),details=node('details');
    const summary=node('summary',(incoming?'보낸 분: ':'받는 분: ')+who+' · '+fmt(r.created_at)+(incoming&&!r.read_at?' · 새 쪽지':''));
    details.append(summary,node('p',r.body,'mail-body'),button(incoming?'답장':'다시 보내기',()=>prefill(who),'secondary'));
    if(incoming)details.append(button('이 회원 차단',async()=>{
     if(!confirm(who+'님의 쪽지를 차단할까요?'))return;
     try{check(await client.rpc('vf_set_message_block',{p_nickname:who,p_block:true}));msg('차단했습니다.')}catch(e){msg(e.message)}
    },'secondary'));
    details.append(button('내 쪽지함에서 삭제',async()=>{
     if(!confirm('내 쪽지함에서 삭제하시겠습니까? 상대방 쪽지는 유지됩니다.'))return;
     try{check(await client.rpc('vf_hide_message',{p_id:r.id}));await refresh()}catch(e){msg(e.message)}
    },'danger'));
    details.addEventListener('toggle',async()=>{
     if(details.open&&incoming&&!r.read_at){
      try{
       check(await client.rpc('vf_read_message',{p_id:r.id}));
       r.read_at=new Date().toISOString();
       summary.textContent='보낸 분: '+who+' · '+fmt(r.created_at)+' · 읽음';
      }catch(e){msg(e.message)}
     }
    });
    line.append(details);list.append(line);
   }
  }catch(e){list.replaceChildren(node('p','쪽지함 연결 오류: '+e.message))}
 }
 await refresh();return prefill;
}

async function staffDashboard(){
 if(!check(await client.rpc('vf_is_staff'))){
  content.append(node('p','스태프 권한이 필요합니다.'));return;
 }
 const tabs=makeTabNav();
 const overview=tabs.add('overview','대시보드');
 const sessions=tabs.add('sessions','명상 운영');
 const members=tabs.add('members','회원 관리');
 const visits=tabs.add('visits','방문 통계');
 const board=tabs.add('board','게시판 관리');
 const mail=tabs.add('mail','쪽지 관리');
 const info=box('운영 현황'),metrics=node('div',undefined,'staff-metrics'),visitMetrics=node('div',undefined,'staff-metrics');
 info.append(metrics,visitMetrics,button('전체 새로고침',()=>init().catch(e=>msg(e.message)),'secondary'));
 overview.append(info);tabs.select(staffTab);

 const today=new Date(new Date(Date.now()+9*3600000).toISOString().slice(0,10)+'T00:00:00+09:00').toISOString();
 const [p,a,total,staff,newMembers,unread]=await Promise.all([
  client.from('vf_programs').select('*').eq('is_visible',true).order('starts_at').limit(200),
  client.from('vf_applications').select('*,vf_profiles(nickname)').order('created_at',{ascending:false}).limit(500),
  client.from('vf_profiles').select('user_id',{count:'exact',head:true}),
  client.from('vf_profiles').select('user_id',{count:'exact',head:true}).eq('role','staff'),
  client.from('vf_profiles').select('user_id',{count:'exact',head:true}).gte('created_at',today),
  client.from('vf_messages').select('id',{count:'exact',head:true}).eq('receiver_id',user.id).is('read_at',null)
 ]);
 const programs=check(p)||[],applications=check(a)||[];
 const titles=new Map(programs.map(x=>[x.id,x.title+' · '+fmt(x.starts_at)]));
 for(const r of [total,staff,newMembers,unread])check(r);
 metrics.append(metric('전체 회원',total.count),metric('스태프',staff.count),metric('오늘 신규 회원',newMembers.count),metric('읽지 않은 내 쪽지',unread.count));
 const mailComposer=await staffMail(mail);
 await memberDashboard(members,tabs,mailComposer);
 await visitDashboard(visits,visitMetrics);

 const monday=box('월요일 특별명상 지정'),mf=node('form'),ml=node('label','진행할 월요일 선택'),ms=node('select');
 ms.required=true;
 const mondays=programs.filter(x=>x.weekly_slot==='mon'&&new Date(x.starts_at)>new Date());
 ml.append(document.createElement('br'),ms);mf.append(ml);
 const mt=field(mf,'특별명상 제목','text'),md=field(mf,'명상 안내','textarea');
 md.required=false;mt.maxLength=150;md.maxLength=5000;
 for(const p of mondays){
  const o=node('option',fmt(p.starts_at)+' · '+p.title);o.value=p.id;ms.append(o);
 }
 function chooseMonday(){
  const p=mondays.find(x=>String(x.id)===ms.value);
  if(p){mt.value=p.title;md.value=p.description||''}
 }
 ms.addEventListener('change',chooseMonday);chooseMonday();
 if(mondays.length){
  submit(mf,'특별명상 지정 저장',async()=>{
   check(await client.rpc('vf_set_monday_session',{p_program:Number(ms.value),p_title:mt.value,p_description:md.value}));
   msg('월요일 특별명상을 저장했습니다.');await init();
  });monday.append(mf);
 }else monday.append(node('p','예정된 월요일 명상이 없습니다.'));
 monday.append(node('small','입장 20:40 · 진행 21:00–21:30'));
 sessions.append(monday);

 const live=box('현재 명상 참석자'),liveList=node('div');
 live.append(liveList);overview.append(live);
 async function refreshLive(){
  try{
   const rows=check(await client.from('vf_attendance').select('*').eq('active',true).gte('last_seen',new Date(Date.now()-90000).toISOString()).order('nickname'))||[];
   liveList.replaceChildren(node('p','현재 '+rows.length+'명'),table(['닉네임','좌석','프로그램','최근 확인'],rows.map(r=>[r.nickname,['앞','중간','뒤'][r.seat],titles.get(r.program_id)||r.program_id,fmt(r.last_seen)])));
  }catch(e){liveList.textContent=e.message}
 }
 await refreshLive();liveTimer=setInterval(refreshLive,10000);
 const ab=box('프로그램 신청자');
 ab.append(table(['프로그램','닉네임','상태','신청일'],applications.map(x=>[titles.get(x.program_id)||x.program_id,x.vf_profiles?.nickname||'회원',x.status==='registered'?'신청':'취소',fmt(x.created_at)])));
 sessions.append(ab);

 const nb=box('공지사항 등록'),nf=node('form');
 const nt=field(nf,'제목','text'),nbody=field(nf,'내용','textarea');
 nt.maxLength=150;nbody.maxLength=5000;
 submit(nf,'공지 등록',async()=>{
  check(await client.from('vf_notices').insert({title:nt.value,body:nbody.value}));
  msg('공지가 등록되었습니다.');await init();
 });
 nb.append(nf);
 const notices=check(await client.from('vf_notices').select('*').order('created_at',{ascending:false}).limit(100))||[];
 nb.append(table(['제목','등록일','관리'],notices.map(x=>[x.title,fmt(x.created_at),button('삭제',async()=>{
  if(!confirm('이 공지를 삭제할까요?'))return;
  try{check(await client.from('vf_notices').delete().eq('id',x.id));await init()}catch(e){msg(e.message)}
 },'danger')])));
 board.append(nb);
 const cb=box('명상 나눔 댓글 관리');
 try{
  const cs=check(await client.from('vf_comments').select('*').order('created_at',{ascending:false}).limit(100))||[];
  cb.append(table(['닉네임','댓글','작성일','관리'],cs.map(c=>[c.author_nickname,c.body,fmt(c.created_at),button('삭제',async()=>{
   if(!confirm('댓글을 삭제하시겠습니까?'))return;
   try{check(await client.rpc('vf_delete_comment',{p_id:c.id}));msg('댓글을 삭제했습니다.');await init()}catch(e){msg(e.message)}
  },'danger')])));
 }catch(e){cb.append(node('p','댓글 서버 연결을 확인해 주세요.'))}
 board.append(cb);
}

init().catch(e=>msg('연결 또는 권한 설정 확인: '+e.message));
