import { createClient } from '@supabase/supabase-js';
import { randomUUID, createHmac } from 'node:crypto';

const URL='https://hnubasckvtsrrlfiwrca.supabase.co';
const PUBLIC='sb_publishable_Ieq180ZYmmSRpqB83UbYrQ_L-NXbld2';
const MAIN_SITE_ORIGIN='https://violetkorea.com';
const INTERNAL_DOMAIN='violet-flame-rho.vercel.app';
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(status,error)=>reply(status,{error});
function validateNickname(value){return typeof value==='string'&&value.trim().length>=2&&value.trim().length<=24&&!/[\u0000-\u001f\u007f]/.test(value);}
function validatePassword(value){return typeof value==='string'&&value.length>=8&&Buffer.byteLength(value,'utf8')<=72&&value.trim().length>0;}
function readSession(data){
 if(!data?.session?.access_token||!data?.session?.refresh_token)throw Error('session_missing');
 return {access_token:data.session.access_token,refresh_token:data.session.refresh_token};
}
function aliasFor(id){return 'member-'+id+'@'+INTERNAL_DOMAIN}
function hash(secret,value){return createHmac('sha256',secret).update(value).digest('hex')}
async function limit(admin,key,action){const {data,error}=await admin.rpc('vf_auth_rate',{p_key:key,p_action:action});if(error)throw Error('rate_setup');return data===true}
async function available(admin,nick){const {data,error}=await admin.rpc('vf_nickname_available',{p_nickname:nick});if(error)throw Error('nickname_setup');return data===true}
async function signIn(email,password){
 const auth=createClient(URL,PUBLIC,opts);
 const {data,error}=await auth.auth.signInWithPassword({email,password});
 if(error||!data?.user)return null;
 return {data,session:readSession(data)};
}
async function verifyMember(request){
 const token=(request.headers.get('authorization')||'').match(/^Bearer ([-\w]+\.[-\w]+\.[-\w]+)$/i)?.[1];
 if(!token||token.length>4096)return reply(401,{reason:'invalid-member'});
 try{
  const auth=createClient(URL,PUBLIC,{...opts,global:{headers:{Authorization:'Bearer '+token}}});
  const {data,error}=await auth.auth.getUser(token);
  if(error&&![400,401,403,422].includes(error.status))return fail(503,'회원 확인 서버에 연결하지 못했습니다.');
  const user=data?.user;
  if(error||!user||user.is_anonymous||user.app_metadata?.vf_nickname_member!==true)return reply(401,{reason:'invalid-member'});
  const profile=await auth.from('vf_profiles').select('nickname').eq('user_id',user.id).maybeSingle();
  if(profile.error)return fail(503,'회원 정보를 확인하지 못했습니다.');
  if(typeof profile.data?.nickname!=='string')return reply(401,{reason:'invalid-member'});
  return reply(200,{userId:user.id,nickname:profile.data.nickname});
 }catch{return fail(503,'회원 확인 서버에 연결하지 못했습니다.')}
}
async function exchangeWebsiteSession(body,key){
 if(!/^[a-f0-9]{64}$/.test(body.ticket||''))return fail(400,'회원 연결을 다시 열어 주세요.');
 try{
  const proof=await fetch(MAIN_SITE_ORIGIN+'/api/ext/v1/meditation-connect/redeem',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'session',ticket:body.ticket}),
   redirect:'error',signal:AbortSignal.timeout(7000)
  });
  if(proof.status===403)return fail(401,'홈페이지 로그인 상태를 확인해 주세요.');
  if(!proof.ok)throw Error('website_session');
  const {userId}=await proof.json();
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(userId||''))return fail(401,'회원 계정을 확인해 주세요.');
  const admin=createClient(URL,key,opts);
  const {data:account,error:accountError}=await admin.auth.admin.getUserById(userId);
  if(accountError)throw Error('website_account');
  const user=account?.user;
  if(user?.id!==userId||user.is_anonymous||user.app_metadata?.vf_nickname_member!==true||
   !/^member-[a-f0-9-]{36}@violet-flame-rho\.vercel\.app$/.test(user.email||''))return fail(403,'명상 회원 계정을 확인해 주세요.');
  const {data:link,error:linkError}=await admin.auth.admin.generateLink({type:'magiclink',email:user.email});
  if(linkError||!link?.properties?.hashed_token||link.user?.id!==userId)throw Error('website_link');
  const auth=createClient(URL,PUBLIC,opts);
  const {data:login,error:loginError}=await auth.auth.verifyOtp({token_hash:link.properties.hashed_token,type:'email'});
  if(loginError||login?.user?.id!==userId)throw Error('website_login');
  return reply(200,{session:readSession(login)});
 }catch{return fail(503,'홈페이지 회원 연결에 실패했습니다. 잠시 후 다시 이용해 주세요.')}
}
async function handleMember(request, fromMainSite){
 if(request.method!=='POST')return fail(405,'지원하지 않는 요청입니다.');
 const origin=request.headers.get('origin');
 if(origin&&origin!==new globalThis.URL(request.url).origin&&!fromMainSite)return fail(403,'잘못된 요청입니다.');
 if(!(request.headers.get('content-type')||'').toLowerCase().includes('application/json'))return fail(400,'잘못된 요청입니다.');
 let body;
 try{const raw=await request.text();if(Buffer.byteLength(raw,'utf8')>8192)return fail(413,'요청이 너무 큽니다.');body=JSON.parse(raw)}catch{return fail(400,'잘못된 요청입니다.')}
 if(!body||typeof body!=='object')return fail(400,'잘못된 요청입니다.');
 const action=body.action;
 if(action==='verify')return origin?fail(403,'잘못된 요청입니다.'):verifyMember(request);
 const key=process.env.SUPABASE_SECRET_KEY;
 if(!key||(!key.startsWith('sb_secret_')&&!key.startsWith('eyJ')))return fail(503,'서버 회원가입 설정 중입니다. 잠시 후 다시 이용해 주세요.');
 if(action==='website-session'){
  if(origin!=='https://meditation.violetkorea.com')return fail(403,'잘못된 요청입니다.');
  return exchangeWebsiteSession(body,key);
 }
 if(fromMainSite&&action==='upgrade')return fail(403,'명상 사이트에서 비밀번호를 설정해 주세요.');
 const publicSession=session=>fromMainSite?{access_token:session.access_token}:session;
 if(!['available','register','login','upgrade'].includes(action))return fail(400,'잘못된 요청입니다.');
 const admin=createClient(URL,key,opts);
 const ip=(request.headers.get('x-vercel-forwarded-for')||request.headers.get('x-forwarded-for')||'unknown').split(',')[0].trim();
 const ipKey=hash(key,'ip:'+ip);
 try{
  if(action!=='upgrade'&&!validateNickname(body.nickname))return fail(400,'닉네임은 2~24자로 입력하세요.');
  const nick=action==='upgrade'?'':body.nickname.trim();
  if(!await limit(admin,ipKey,action))return fail(429,'요청이 많습니다. 잠시 후 다시 시도해 주세요.');
  if(action==='available'){
   const free=await available(admin,nick);return reply(200,{available:free});
  }
  if(action==='login'){
   if(typeof body.password!=='string'||!body.password.length||Buffer.byteLength(body.password,'utf8')>72)return fail(400,'닉네임과 비밀번호를 입력하세요.');
   if(!await limit(admin,hash(key,'nick:'+nick.toLowerCase()),'login-nickname'))return fail(429,'로그인 시도가 많습니다. 잠시 후 다시 시도해 주세요.');
   const {data:rows,error}=await admin.rpc('vf_member_login_record',{p_nickname:nick});if(error)throw Error('login_setup');
   const record=rows?.[0];
   if(!record)return fail(401,'닉네임 또는 비밀번호가 올바르지 않습니다.');
   const logged=await signIn(record.internal_email,body.password);
   if(!logged||logged.data.user.id!==record.user_id)return fail(401,'닉네임 또는 비밀번호가 올바르지 않습니다.');
   return reply(200,{session:publicSession(logged.session)});
  }
  if(!validatePassword(body.password))return fail(400,'비밀번호는 8자 이상, 최대 72바이트로 입력하세요.');
  if(action==='register'){
   if(!await limit(admin,'global','register-global'))return fail(429,'현재 가입 요청이 많습니다. 잠시 후 시도해 주세요.');
   if(!await available(admin,nick))return fail(409,'이미 사용 중인 닉네임입니다.');
   const email=aliasFor(randomUUID());
   const {data:created,error:createError}=await admin.auth.admin.createUser({email,password:body.password,email_confirm:true,app_metadata:{vf_nickname_member:true,vf_nickname:nick}});
   if(createError||!created?.user?.id)throw Error('auth_create');
   const uid=created.user.id;
   const {error}=await admin.rpc('vf_register_password_member',{p_uid:uid,p_nickname:nick,p_email:email});
   if(error){
    // 이번 요청이 만든 미완성 계정만 정리. 기존 회원은 절대 삭제하지 않습니다.
    await admin.auth.admin.deleteUser(uid);
    if(error.code==='23505')return fail(409,'이미 사용 중인 닉네임입니다.');
    throw Error('profile_create');
   }
   const logged=await signIn(email,body.password);
   if(!logged)return reply(201,{registered:true});
   return reply(201,{registered:true,session:publicSession(logged.session)});
  }
  // 기존 익명 회원의 계정 보존: 검증된 현재 세션의 실제 UID만 사용할 수 있습니다.
  const token=(request.headers.get('authorization')||'').match(/^Bearer (.+)$/i)?.[1];
  if(!token)return fail(401,'기존 회원 계정으로 로그인한 브라우저에서 이용하세요.');
  const auth=createClient(URL,PUBLIC,opts);
  const {data:me,error:meError}=await auth.auth.getUser(token);
  if(meError||!me?.user)return fail(401,'로그인 상태를 확인해 주세요.');
  const old=me.user, email=aliasFor(old.id);
  const {data:p,error:pError}=await admin.from('vf_profiles').select('role,nickname').eq('user_id',old.id).maybeSingle();
  if(pError||!p||!['member','staff'].includes(p.role))return fail(403,'일반회원만 이용할 수 있습니다.');
  const {data:records,error:rError}=await admin.rpc('vf_member_login_record',{p_nickname:p.nickname});
  if(rError)throw Error('login_setup');
  if(records?.length)return fail(409,'이미 비밀번호가 설정된 계정입니다.');
  if(!old.is_anonymous&&old.email!==email)return fail(403,'이 계정은 비밀번호 전환 대상이 아닙니다.');
  const {error:updateError}=await admin.auth.admin.updateUserById(old.id,{email,password:body.password,email_confirm:true,app_metadata:{vf_nickname_member:true,vf_nickname:p.nickname}});
  if(updateError)throw Error('auth_upgrade');
  const {error:linkError}=await admin.rpc('vf_link_password_member',{p_uid:old.id,p_email:email});
  if(linkError)throw Error('link_upgrade');
  const logged=await signIn(email,body.password);
  if(!logged)return reply(200,{upgraded:true});
  return reply(200,{upgraded:true,session:logged.session});
 }catch(e){
  // 비밀번호, 세션 토큰, API 키 등은 기록하거나 반환하지 않습니다.
  return fail(503,'회원 인증 서버 설정을 확인해 주세요. 잠시 후 다시 시도해 주세요.');
 }
}
async function handler(request){
 const fromMainSite=request.headers.get('origin')===MAIN_SITE_ORIGIN;
 if(!fromMainSite)return handleMember(request,false);
 const headers=new Headers({
  'Access-Control-Allow-Origin':MAIN_SITE_ORIGIN,
  'Access-Control-Allow-Methods':'POST',
  'Access-Control-Allow-Headers':'Content-Type',
  'Vary':'Origin',
  'Cache-Control':'no-store'
 });
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 const result=await handleMember(request,true);
 for(const [name,value] of result.headers)headers.set(name,value);
 return new Response(result.body,{status:result.status,headers});
}
export default {fetch:handler};
