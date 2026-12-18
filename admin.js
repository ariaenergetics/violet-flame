'use strict';
const $=id=>document.getElementById(id),content=$('admin-content'),member=$('admin-member');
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
 if(!client){if(!window.supabase)throw Error('연결 라이브러리 오류');client=window.supabase.createClient(VF_URL,VF_PUBLISHABLE_KEY,{auth:{storageKey:'vf-admin-session'}})}
 user=check(await client.auth.getSession()).session?.user||null;profile=null;member.replaceChildren();content.replaceChildren();
 if(!user){login();return}
 member.append(node('small',user.email||''),button('로그아웃',async()=>{try{check(await client.auth.signOut());msg();await init()}catch(e){msg(e.message)}},'secondary'));
 if(user.is_anonymous){content.append(node('p','운영자 페이지에서는 이메일 계정이 필요합니다.'));return}
 profile=check(await client.from('vf_profiles').select('*').eq('user_id',user.id).maybeSingle());
 if(!profile){registerOperator();return}
 member.prepend(node('span',profile.nickname+'님'),button('쪽지함',()=>location.href='mail.html?operator=1','secondary'));
 if(!['admin','staff'].includes(profile.role)){await pending();return}
 await dashboard();
}
function login(){
 const b=box('운영자 로그인'),form=node('form');const email=field(form,'이메일','email'),password=field(form,'비밀번호','password');password.autocomplete='current-password';
 submit(form,'로그인',async()=>{check(await client.auth.signInWithPassword({email:email.value,password:password.value}));msg();await init()});b.append(form,button('스태프 계정 신청',()=>signup(),'secondary'));content.append(b);
}
function signup(){
 content.replaceChildren();const b=box('스태프 계정 가입'),form=node('form'),email=field(form,'이메일','email'),pw=field(form,'비밀번호','password');pw.minLength=12;pw.autocomplete='new-password';
 b.append(node('p','이메일 확인 후 운영자 로그인을 하고 스태프 권한을 신청하세요. 관리자의 승인이 있어야 명단을 볼 수 있습니다.'));
 submit(form,'가입',async()=>{check(await client.auth.signUp({email:email.value,password:pw.value,options:{emailRedirectTo:new URL('admin.html',location.href).href}}));msg('이메일 확인을 완료한 뒤 로그인해 주세요.');await init()});b.append(form,button('로그인으로 돌아가기',()=>{content.replaceChildren();login()},'secondary'));content.append(b)
}
function registerOperator(){
 const b=box('운영자 닉네임 설정'),form=node('form'),nickname=field(form,'표시 닉네임','text');nickname.minLength=2;nickname.maxLength=24;
 submit(form,'저장',async()=>{check(await client.rpc('vf_register',{p_nickname:nickname.value}));msg();await init()});b.append(form);content.append(b);
}
async function pending(){
 const b=box('스태프 승인'),r=check(await client.from('vf_staff_requests').select('status').eq('user_id',user.id).maybeSingle());
 b.append(node('p',r?.status==='pending'?'관리자 승인 대기 중입니다.':r?.status==='rejected'?'스태프 권한 신청이 반려되었습니다.':'스태프 권한을 신청할 수 있습니다.'));
 if(r?.status!=='pending')b.append(button('스태프 권한 신청',async()=>{try{check(await client.rpc('vf_request_staff'));msg('신청이 접수되었습니다.');await init()}catch(e){msg(e.message)}}));
 b.append(button('승인 상태 새로고침',()=>init().catch(e=>msg(e.message)),'secondary'));content.append(b);
}
async function dashboard(){
 const admin=profile.role==='admin';content.replaceChildren();const info=box(admin?'관리자 대시보드':'스태프 대시보드');info.append(node('p',admin?'프로그램, 공지, 회원, 스태프 승인 및 참석자 관리':'회원·신청·참석자 확인'),button('새로고침',()=>init().catch(e=>msg(e.message)),'secondary'));content.append(info);
 const [p,m,a]=await Promise.all([client.from('vf_programs').select('*').order('starts_at',{ascending:false}).limit(100),client.from('vf_profiles').select('user_id,nickname,role,created_at').order('created_at',{ascending:false}).limit(500),client.from('vf_applications').select('*').order('created_at',{ascending:false}).limit(500)]);
 const programs=check(p)||[],profiles=check(m)||[],applications=check(a)||[];
 const names=new Map(profiles.map(x=>[x.user_id,x.nickname])), titles=new Map(programs.map(x=>[x.id,x.title+' · '+fmt(x.starts_at)]));
 const live=box('현재 참석자'),liveList=node('div');live.append(liveList);content.append(live);
 async function refreshLive(){try{const rows=check(await client.from('vf_attendance').select('*').eq('active',true).gte('last_seen',new Date(Date.now()-90000).toISOString()).order('nickname'))||[];
 liveList.replaceChildren(node('p','현재 '+rows.length+'명'),table(['닉네임','좌석','프로그램','최근 확인'],rows.map(r=>[r.nickname,['앞','중간','뒤'][r.seat],titles.get(r.program_id)||r.program_id,fmt(r.last_seen)])));
 }catch(e){liveList.textContent=e.message}}
 await refreshLive();liveTimer=setInterval(refreshLive,10000);
 const ab=box('프로그램 신청자');ab.append(table(['프로그램','닉네임','상태','신청일'],applications.map(x=>[titles.get(x.program_id)||x.program_id,names.get(x.user_id)||'회원',x.status==='registered'?'신청':'취소',fmt(x.created_at)])));content.append(ab);
 const mb=box('회원 명단');mb.append(table(['닉네임','권한','등록일'],profiles.map(x=>[x.nickname,({admin:'관리자',staff:'스태프',member:'회원'})[x.role],fmt(x.created_at)])));content.append(mb);
 if(!admin)return;
 const monday=box('월요일 특별명상 지정'),mf=node('form'),ml=node('label','진행할 월요일 선택'),ms=node('select');ms.required=true;
 const mondays=programs.filter(x=>x.weekly_slot==='mon'&&x.is_visible!==false&&new Date(x.ends_at)>new Date()).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at));
 ml.append(document.createElement('br'),ms);mf.append(ml);
 const mt=field(mf,'특별명상 제목','text','이번 주 세션의 정확한 이름'),md=field(mf,'명상 안내','textarea','세션 내용 또는 안내');md.required=false;mt.maxLength=150;
 for(const p of mondays){const o=node('option',fmt(p.starts_at)+' · '+p.title);o.value=p.id;ms.append(o)}
 function chooseMonday(){const p=mondays.find(x=>String(x.id)===ms.value);if(p){mt.value=p.title;md.value=p.description||''}}
 ms.addEventListener('change',chooseMonday);chooseMonday();
 if(mondays.length)submit(mf,'특별명상 지정 저장',async()=>{check(await client.from('vf_programs').update({title:mt.value.trim(),description:md.value.trim()}).eq('id',Number(ms.value)).eq('weekly_slot','mon'));msg('월요일 특별명상 제목을 저장했습니다.');await init()});
 else monday.append(node('p','예정된 월요일 일정이 없습니다.'));
 monday.append(mf,node('small','입장 20:40 · 진행 21:00–21:30. 날짜별로 원하는 세션을 지정할 수 있습니다.'));content.append(monday);
 const cb=box('명상 나눔 댓글 관리');try{const cs=check(await client.from('vf_comments').select('*').order('created_at',{ascending:false}).limit(100))||[];cb.append(table(['닉네임','댓글','작성일','관리'],cs.map(c=>[c.author_nickname,c.body,fmt(c.created_at),button('삭제',async()=>{if(!confirm('이 댓글을 삭제하시겠습니까?'))return;try{check(await client.rpc('vf_delete_comment',{p_id:c.id}));msg('댓글을 삭제했습니다.');await init()}catch(e){msg(e.message)}},'secondary')])))}catch(e){cb.append(node('p','댓글 설정 확인이 필요합니다.'))}content.append(cb);
 const sb=box('스태프 승인 및 권한 회수'),requests=check(await client.from('vf_staff_requests').select('*').order('created_at',{ascending:false}))||[];
 sb.append(table(['신청자','신청일','상태','승인 / 반려'],requests.map(x=>{const controls=node('div');for(const [label,value] of [['승인',true],['반려·권한 회수',false]])controls.append(button(label,async()=>{try{if(!confirm((value?'승인':'반려 또는 권한 회수')+'하시겠습니까?'))return;check(await client.rpc('vf_staff_decision',{p_user:x.user_id,p_approve:value}));msg('처리되었습니다.');await init()}catch(e){msg(e.message)}},'secondary'));return [names.get(x.user_id)||'회원',fmt(x.created_at),({pending:'대기',approved:'승인',rejected:'반려'})[x.status],controls]})));content.append(sb);
 const pb=box('명상 프로그램 등록'),pf=node('form'),title=field(pf,'프로그램 제목','text'),desc=field(pf,'안내','textarea'),door=field(pf,'입장 시작 (한국 시간)','datetime-local'),beg=field(pf,'명상 시작 (한국 시간)','datetime-local'),end=field(pf,'명상 종료 (한국 시간)','datetime-local');desc.required=false;
 submit(pf,'프로그램 추가',async()=>{const asKst=d=>new Date(d+':00+09:00').toISOString();const day=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',weekday:'short'}).format(new Date(asKst(beg.value)));const slot=({Mon:'mon',Wed:'wed',Fri:'fri'})[day];if(!slot)throw Error('월·수·금 일정만 등록할 수 있습니다.');check(await client.from('vf_programs').insert({title:title.value,description:desc.value,doors_at:asKst(door.value),starts_at:asKst(beg.value),ends_at:asKst(end.value),weekly_slot:slot,is_visible:true}));msg('프로그램이 등록되었습니다.');await init()});pb.append(pf,table(['프로그램','입장 시작','시작','종료','표시'],programs.map(x=>[x.title,fmt(x.doors_at),fmt(x.starts_at),fmt(x.ends_at),x.is_visible===false?'숨김':'공개'])));content.append(pb);
 const nb=box('공지사항 등록'),nf=node('form'),nt=field(nf,'제목','text'),nbody=field(nf,'내용','textarea');nt.maxLength=150;nbody.maxLength=5000;
 submit(nf,'공지 등록',async()=>{check(await client.from('vf_notices').insert({title:nt.value,body:nbody.value}));msg('공지를 등록했습니다.');await init()});nb.append(nf);
 const notices=check(await client.from('vf_notices').select('*').order('created_at',{ascending:false}).limit(100))||[];
 nb.append(table(['제목','등록일','관리'],notices.map(x=>[x.title,fmt(x.created_at),button('삭제',async()=>{if(!confirm('이 공지를 삭제할까요?'))return;try{check(await client.from('vf_notices').delete().eq('id',x.id));await init()}catch(e){msg(e.message)}},'secondary')])));content.append(nb);
}
init().catch(e=>msg('연결 또는 권한 설정 확인: '+e.message));
