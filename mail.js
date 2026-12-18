'use strict';
const $=id=>document.getElementById(id),content=$('mail-content');
const query=new URLSearchParams(location.search),operator=query.get('operator')==='1';
let client,user,profile,mode='inbox';
function node(t,v,cls){const e=document.createElement(t);if(v!==undefined)e.textContent=v;if(cls)e.className=cls;return e}
function button(t,f,cls){const b=node('button',t,cls);b.type='button';b.addEventListener('click',f);return b}
function msg(t=''){$('mail-message').textContent=t}
function check(r){if(r.error)throw Error(r.error.message);return r.data}
const fmt=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t));
let target=null,body=null,mailList=null;
function openCompose(name=''){target.value=name;body.focus();target.scrollIntoView({behavior:'smooth',block:'center'})}
function compose(){
 const card=node('section',undefined,'box');card.append(node('h2','쪽지 보내기'));
 const form=node('form'),label1=node('label','받는 분 닉네임');target=node('input');target.required=true;target.minLength=2;target.maxLength=24;target.placeholder='정확한 닉네임';target.value=query.get('to')||'';label1.append(document.createElement('br'),target);
 const label2=node('label','내용');body=node('textarea');body.required=true;body.maxLength=2000;body.rows=5;body.placeholder='쪽지 내용을 작성해 주세요.';label2.append(document.createElement('br'),body);
 const b=node('button','보내기');b.type='submit';form.append(label1,label2,b);
 form.addEventListener('submit',async e=>{e.preventDefault();b.disabled=true;try{
 check(await client.rpc('vf_send_message',{p_to:target.value,p_body:body.value}));body.value='';msg('쪽지를 보냈습니다.');mode='sent';await refresh();
 }catch(e){msg(e.message)}finally{b.disabled=false}});
 card.append(form);return card;
}
async function refresh(){
 const tabs=$('mail-tabs');if(tabs)tabs.replaceChildren(button('받은 쪽지',()=>{mode='inbox';refresh().catch(e=>msg(e.message))},mode==='inbox'?'':'secondary'),button('보낸 쪽지',()=>{mode='sent';refresh().catch(e=>msg(e.message))},mode==='sent'?'':'secondary'),button('차단 관리',()=>{mode='blocks';refresh().catch(e=>msg(e.message))},mode==='blocks'?'':'secondary'),button('새로고침',()=>refresh().catch(e=>msg(e.message)),'secondary'));
 mailList.replaceChildren();
 if(mode==='blocks'){
 const blocks=check(await client.from('vf_message_blocks').select('blocked_nickname,created_at').order('created_at',{ascending:false}))||[];
 mailList.append(node('h2','차단한 회원'));
 if(!blocks.length)mailList.append(node('p','차단한 회원이 없습니다.'));
 for(const b of blocks){const r=node('div',undefined,'item');r.append(node('strong',b.blocked_nickname),button('차단 해제',async()=>{try{check(await client.rpc('vf_set_message_block',{p_nickname:b.blocked_nickname,p_block:false}));msg('차단을 해제했습니다.');await refresh()}catch(e){msg(e.message)}},'secondary'));mailList.append(r)}
 return;
 }
 const incoming=mode==='inbox',rows=check(await client.from('vf_messages').select('id,sender_nickname,receiver_nickname,body,created_at,read_at').eq(incoming?'receiver_id':'sender_id',user.id).order('created_at',{ascending:false}).limit(100))||[];
 mailList.append(node('h2',incoming?'받은 쪽지':'보낸 쪽지'));
 if(!rows.length)mailList.append(node('p','쪽지가 없습니다.'));
 for(const r of rows){
 const other=incoming?r.sender_nickname:r.receiver_nickname,card=node('div',undefined,'item'),header=node('div',undefined,'mail-heading'),preview=node('span',r.body.slice(0,70)+(r.body.length>70?'…':''),'mail-preview'),detail=node('div',undefined,'mail-detail');detail.hidden=true;
 const headerBtn=button((incoming?'보낸 분: ':'받는 분: ')+other,async()=>{detail.hidden=!detail.hidden;if(!detail.hidden&&incoming&&!r.read_at){try{check(await client.rpc('vf_read_message',{p_id:r.id}));mark.textContent='읽음';r.read_at=new Date().toISOString()}catch(e){msg(e.message)}}},'nickname-button');
 const mark=node('small',incoming?(r.read_at?'읽음':'새 쪽지'):(r.read_at?'읽음':'읽지 않음'));
 header.append(headerBtn,mark,node('small',fmt(r.created_at)));
 detail.append(node('p',r.body),button(incoming?'답장':'다시 보내기',()=>openCompose(other)));
 if(incoming)detail.append(button('이 회원 차단',async()=>{if(!confirm(other+' 님의 쪽지를 차단할까요?'))return;try{check(await client.rpc('vf_set_message_block',{p_nickname:other,p_block:true}));msg('차단했습니다. 이전 쪽지는 보관됩니다.')}catch(e){msg(e.message)}},'secondary'));
 card.append(header,preview,detail);mailList.append(card);
 }
}
(async()=>{try{
 if(!window.supabase)throw Error('서버 연결 라이브러리를 불러오지 못했습니다.');
 client=window.supabase.createClient(VF_URL,VF_PUBLISHABLE_KEY,{auth:{storageKey:operator?'vf-admin-session':'vf-member-session'}});
 user=check(await client.auth.getSession()).session?.user;
 if(!user){msg('로그인 후 쪽지함을 이용해 주세요.');$('mail-back').href=operator?'admin.html':'index.html';return}
 profile=check(await client.from('vf_profiles').select('nickname,role').eq('user_id',user.id).maybeSingle());
 if(!profile){msg('닉네임 등록 후 이용해 주세요.');return}
 $('mail-member').textContent=profile.nickname+'님';
 $('mail-back').href=operator?'admin.html':'index.html';$('mail-back').textContent=operator?'운영자 페이지로 돌아가기':'명상센터로 돌아가기';
 content.append(compose());const box=node('section',undefined,'box');const tabs=node('div');tabs.id='mail-tabs';mailList=node('div');box.append(tabs,mailList);content.append(box);await refresh();
}catch(e){msg('쪽지함 연결 오류: '+e.message)}})();
