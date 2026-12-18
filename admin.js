'use strict';
const $=id=>document.getElementById(id),content=$('admin-content'),member=$('admin-member');
const staffMode=new URLSearchParams(location.search).get('mode')==='staff';
let client=null,user=null,profile=null,liveTimer=0;
function node(type,text,cls){const e=document.createElement(type);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function button(text,fn,cls){const b=node('button',text,cls);b.type='button';b.addEventListener('click',fn);return b}
function msg(t=''){$('admin-message').textContent=t}
function check(r){if(r.error)throw Error(r.error.message);return r.data}
const fmt=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t));
function field(form,title,type,placeholder=''){const label=node('label',title),input=node(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;input.placeholder=placeholder;input.required=true;label.append(document.createElement('br'),input);form.append(label);return input}
function submit(form,label,onSubmit){const b=node('button',label);b.type='submit';form.append(b);form.addEventListener('submit',async e=>{e.preventDefault();b.disabled=true;try{await onSubmit()}catch(e){msg(e.message)}finally{b.disabled=false}})}
function box(title){const b=node('section',undefined,'box');b.append(node('h2',title));return b}
function table(headers,rows){const wrapper=node('div',undefined,'data'),t=node('table'),thead=node('thead'),tr=node('tr');headers.forEach(x=>tr.append(node('th',x)));thead.append(tr);t.append(thead);const body=node('tbody');for(const row of rows){const line=node('tr');for(const x of row){let td=node('td');if(x instanceof Node)td.append(x);else td.textContent=x==null?'—':String(x);line.append(td)}body.append(line)}t.append(body);wrapper.append(t);return wrapper}
async function init(){
 if(liveTimer){clearInterval(liveTimer);liveTimer=0}
 if(!client){if(!window.supabase)throw Error('서버 연결 라이브러리 오류');client=window.supabase.createClient(VF_URL,VF_PUBLISHABLE_KEY,{auth:{storageKey:staffMode?'vf-member-session':'vf-admin-session'}})}
 user=check(await client.auth.getSession()).session?.user||null;profile=null;member.replaceChildren();content.replaceChildren();
 document.querySelector('h1').textContent=staffMode?'스태프 관리자':'최고관리자';
 if(!user){if(staffMode){content.append(node('p','홈페이지에서 지정된 스태프 닉네임으로 로그인한 뒤 관리자 메뉴를 이용하세요.'));return}login();return}
 profile=check(await client.from('vf_profiles').select('*').eq('user_id',user.id).maybeSingle());
 if(staffMode){
   if(profile?.role!=='staff'){content.append(node('p','현재 이 계정에는 스태프 권한이 없습니다. 최고관리자에게 지정을 요청하세요.'));return}
   member.append(node('span',profile.nickname+'님'),button('쪽지함',()=>location.href='mail.html','secondary'),button('홈페이지',()=>location.href='index.html','secondary'));
   await staffDashboard();return;
 }
 member.append(node('small',user.email||''),button('로그아웃',async()=>{try{check(await client.auth.signOut());msg();await init()}catch(e){msg(e.message)}},'secondary'));
 if(user.is_anonymous||profile?.role!=='admin'){content.append(node('p','최고관리자 권한이 없는 계정입니다.'));return}
 member.prepend(node('span',profile.nickname+'님'));
 await adminDashboard();
}
function login(){
 const b=box('최고관리자 로그인'),form=node('form');const email=field(form,'이메일','email'),password=field(form,'비밀번호','password');password.autocomplete='current-password';
 submit(form,'로그인',async()=>{check(await client.auth.signInWithPassword({email:email.value,password:password.value}));msg();await init()});b.append(form);content.append(b);
}
async function adminDashboard(){
 const allowed=check(await client.rpc('vf_is_admin'));if(!allowed){content.append(node('p','최고관리자 권한이 필요합니다.'));return}
 const b=box('스태프 관리자 지정');b.append(node('p','가입한 일반회원 중 운영을 맡길 회원을 스태프로 지정하거나 권한을 회수하세요.'));
 const search=node('input');search.placeholder='닉네임 검색';search.setAttribute('aria-label','닉네임 검색');
 const list=node('div');b.append(search,button('새로고침',()=>init().catch(e=>msg(e.message)),'secondary'),list);content.append(b);
 const rows=check(await client.from('vf_profiles').select('user_id,nickname,role,created_at').order('created_at',{ascending:false}).limit(1000))||[];
 function render(){
  const n=search.value.trim().toLowerCase();
  const filtered=rows.filter(x=>!n||x.nickname.toLowerCase().includes(n));
  const data=filtered.map(x=>{
    const control=node('div');
    if(x.role==='admin')control.append(node('small','최고관리자 · 변경할 수 없음'));
    else {
      const grant=x.role!=='staff',label=grant?'스태프 지정':'권한 회수';
      control.append(button(label,async()=>{if(!confirm(x.nickname+'님에게 '+(grant?'스태프 권한을 부여':'스태프 권한을 회수')+'할까요?'))return;
        try{check(await client.rpc('vf_admin_set_staff',{p_user:x.user_id,p_grant:grant}));msg(x.nickname+'님 '+(grant?'스태프 지정 완료':'권한 회수 완료'));await init()}catch(e){msg(e.message)}},grant?'':'secondary'));
    }
    return [x.nickname,({admin:'최고관리자',staff:'스태프',member:'일반회원'})[x.role],fmt(x.created_at),control]
  });
  list.replaceChildren(node('p','전체 '+rows.length+'명 · 스태프 '+rows.filter(x=>x.role==='staff').length+'명'),table(['닉네임','현재 권한','가입일','권한 지정'],data));
 }
 search.addEventListener('input',render);render();
}
async function staffDashboard(){
 const allowed=check(await client.rpc('vf_is_staff'));if(!allowed){content.append(node('p','스태프 권한이 필요합니다.'));return}
 const info=box('스태프 대시보드');info.append(node('p','월요일 특별명상 지정 · 공지 등록 · 댓글 및 참석자 확인'),button('새로고침',()=>init().catch(e=>msg(e.message)),'secondary'));content.append(info);
 const [p,m,a]=await Promise.all([client.from('vf_programs').select('*').eq('is_visible',true).order('starts_at').limit(200),client.from('vf_profiles').select('user_id,nickname,role,created_at').order('created_at',{ascending:false}).limit(1000),client.from('vf_applications').select('*').order('created_at',{ascending:false}).limit(500)]);
 const programs=check(p)||[],profiles=check(m)||[],applications=check(a)||[],names=new Map(profiles.map(x=>[x.user_id,x.nickname])),titles=new Map(programs.map(x=>[x.id,x.title+' · '+fmt(x.starts_at)]));
 // 월요일 특별세션을 제일 위에 배치
 const monday=box('월요일 특별명상 지정'),mf=node('form'),ml=node('label','진행할 월요일 선택'),ms=node('select');ms.required=true;
 const mondays=programs.filter(x=>x.weekly_slot==='mon'&&new Date(x.starts_at)>new Date());
 ml.append(document.createElement('br'),ms);mf.append(ml);
 const mt=field(mf,'특별명상 제목','text','이번 특별세션의 정확한 제목'),md=field(mf,'명상 안내','textarea','세션 내용 또는 안내');md.required=false;mt.maxLength=150;md.maxLength=5000;
 for(const p of mondays){const o=node('option',fmt(p.starts_at)+' · '+p.title);o.value=p.id;ms.append(o)}
 function chooseMonday(){const p=mondays.find(x=>String(x.id)===ms.value);if(p){mt.value=p.title;md.value=p.description||''}}
 ms.addEventListener('change',chooseMonday);chooseMonday();
 if(mondays.length){submit(mf,'특별명상 지정 저장',async()=>{check(await client.rpc('vf_set_monday_session',{p_program:Number(ms.value),p_title:mt.value,p_description:md.value}));msg('월요일 특별명상 제목을 저장했습니다.');await init()});monday.append(mf)}else monday.append(node('p','예정된 월요일 명상 일정이 없습니다.'));
 monday.append(node('small','입장 20:40 · 진행 21:00–21:30. 날짜별로 원하는 세션을 지정할 수 있습니다.'));content.append(monday);

 const live=box('현재 참석자'),liveList=node('div');live.append(liveList);content.append(live);
 async function refreshLive(){try{const rows=check(await client.from('vf_attendance').select('*').eq('active',true).gte('last_seen',new Date(Date.now()-90000).toISOString()).order('nickname'))||[];
 liveList.replaceChildren(node('p','현재 '+rows.length+'명'),table(['닉네임','좌석','프로그램','최근 확인'],rows.map(r=>[r.nickname,['앞','중간','뒤'][r.seat],titles.get(r.program_id)||r.program_id,fmt(r.last_seen)])));
 }catch(e){liveList.textContent=e.message}}
 await refreshLive();liveTimer=setInterval(refreshLive,10000);
 const ab=box('프로그램 신청자');ab.append(table(['프로그램','닉네임','상태','신청일'],applications.map(x=>[titles.get(x.program_id)||x.program_id,names.get(x.user_id)||'회원',x.status==='registered'?'신청':'취소',fmt(x.created_at)])));content.append(ab);

 const nb=box('공지사항 등록'),nf=node('form'),nt=field(nf,'제목','text'),nbody=field(nf,'내용','textarea');nt.maxLength=150;nbody.maxLength=5000;
 submit(nf,'공지 등록',async()=>{check(await client.from('vf_notices').insert({title:nt.value,body:nbody.value}));msg('공지가 등록되었습니다.');await init()});nb.append(nf);
 const notices=check(await client.from('vf_notices').select('*').order('created_at',{ascending:false}).limit(100))||[];
 nb.append(table(['제목','등록일','관리'],notices.map(x=>[x.title,fmt(x.created_at),button('삭제',async()=>{if(!confirm('이 공지를 삭제할까요?'))return;try{check(await client.from('vf_notices').delete().eq('id',x.id));await init()}catch(e){msg(e.message)}},'secondary')])));content.append(nb);

 const cb=box('명상 나눔 댓글 관리');try{const cs=check(await client.from('vf_comments').select('*').order('created_at',{ascending:false}).limit(100))||[];cb.append(table(['닉네임','댓글','작성일','관리'],cs.map(c=>[c.author_nickname,c.body,fmt(c.created_at),button('삭제',async()=>{if(!confirm('이 댓글을 삭제하시겠습니까?'))return;try{check(await client.rpc('vf_delete_comment',{p_id:c.id}));msg('댓글을 삭제했습니다.');await init()}catch(e){msg(e.message)}},'secondary')])))}catch(e){cb.append(node('p','댓글 서버 연결을 확인해 주세요.'))}content.append(cb);
}
init().catch(e=>msg('연결 또는 권한 설정 확인: '+e.message));
