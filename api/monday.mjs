import { createClient } from '@supabase/supabase-js';

const URL='https://hnubasckvtsrrlfiwrca.supabase.co';
const PUBLIC='sb_publishable_Ieq180ZYmmSRpqB83UbYrQ_L-NXbld2';
const SITE='https://violetkorea.com';
const authOptions={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
const headers={
 'Access-Control-Allow-Origin':SITE,
 'Access-Control-Allow-Methods':'POST',
 'Access-Control-Allow-Headers':'Content-Type',
 'Cache-Control':'no-store',
 'Vary':'Origin'
};
const reply=(status,data)=>Response.json(data,{status,headers});
const fail=(status,error)=>reply(status,{error});

function mondaySettings(body){
 const config=body?.p_config;
 if(!Number.isSafeInteger(body?.p_program)||body.p_program<1||
  typeof body.p_title!=='string'||!body.p_title.trim()||body.p_title.length>150||
  typeof body.p_description!=='string'||body.p_description.length>5000||
  !['all','count','none'].includes(body.p_visibility)||
  !/^[-a-z0-9]{1,80}$/.test(config?.hall_id||'')||
  !/^#[0-9a-f]{6}$/i.test(config?.color||'')||
  !Number.isInteger(config?.strength)||config.strength<0||config.strength>100||
  typeof config.effect!=='string'||config.effect.length>60||
  typeof config.surround!=='string'||config.surround.length>60)return null;
 return {p_program:body.p_program,p_title:body.p_title,p_description:body.p_description,p_visibility:body.p_visibility,
  p_config:{hall_id:config.hall_id,color:config.color,strength:config.strength,effect:config.effect,surround:config.surround}};
}

async function saveSettings(admin,userId,settings){
 // Use the existing staff RPC with the verified account's identity. The session stays server-side.
 const {data:account,error:accountError}=await admin.auth.admin.getUserById(userId);
 const user=account?.user;
 if(accountError||user?.id!==userId||user.is_anonymous||user.app_metadata?.vf_nickname_member!==true||
  !/^member-[a-f0-9-]{36}@violet-flame-rho\.vercel\.app$/.test(user.email||''))return fail(403,'이 명상 계정의 스태프 권한을 확인해 주세요.');
 const {data:link,error:linkError}=await admin.auth.admin.generateLink({type:'magiclink',email:user.email});
 const tokenHash=link?.properties?.hashed_token;
 if(linkError||!tokenHash||link.user?.id!==userId)throw Error('staff_auth');
 const staff=createClient(URL,PUBLIC,{auth:authOptions});
 const {data:login,error:loginError}=await staff.auth.verifyOtp({token_hash:tokenHash,type:'email'});
 if(loginError||!login?.session||login.user?.id!==userId)throw Error('staff_auth');
 try{
  const {data:allowed,error:permissionError}=await staff.rpc('vf_is_staff');
  if(permissionError)throw Error('staff_role');
  if(!allowed)return fail(403,'명상 관리자에서 스태프 지정을 확인해 주세요.');
  const {error}=await staff.rpc('vf_set_monday_hall',settings);
  if(error)return fail(422,'명상 설정을 저장하지 못했습니다. 선택한 월요일 일정과 입력값을 확인해 주세요.');
  return reply(200,{ok:true});
 }finally{
  await staff.auth.signOut({scope:'local'}).catch(()=>{});
 }
}

async function handler(request){
 if(request.headers.get('origin')!==SITE)return fail(403,'바이올렛불꽃 관리자에서 열어 주세요.');
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return fail(405,'지원하지 않는 요청입니다.');
 let body;
 try{
  const raw=await request.text();
  if(Buffer.byteLength(raw,'utf8')>24000)return fail(413,'명상 안내가 너무 깁니다.');
  body=JSON.parse(raw);
 }catch{return fail(400,'요청을 확인해 주세요.')}
 if(!['list','save'].includes(body?.action)||!/^[a-f0-9]{64}$/.test(body.ticket||''))return fail(400,'명상 설정 화면을 다시 열어 주세요.');
 const settings=body.action==='save'?mondaySettings(body.settings):null;
 if(body.action==='save'&&!settings)return fail(400,'월요일 일정과 명상 설정을 확인해 주세요.');
 let stage='홈페이지 로그인 연결';
 try{
  const proof=await fetch(SITE+'/api/ext/v1/monday-access/redeem',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action:body.action,ticket:body.ticket}),redirect:'error',signal:AbortSignal.timeout(7000)
  });
  if(proof.status===403)return fail(403,'홈페이지에서 스태프 권한을 확인해 주세요.');
  if(!proof.ok)throw Error('main_site_auth');
  const {userId}=await proof.json();
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(userId||''))throw Error('main_site_auth');
  stage='명상 스태프 권한 확인';
  const key=process.env.SUPABASE_SECRET_KEY;
  if(!key)throw Error('staff_setup');
  const admin=createClient(URL,key,{auth:authOptions});
  const {data:role,error:roleError}=await admin.from('vf_profiles').select('role').eq('user_id',userId).maybeSingle();
  if(roleError)throw Error('staff_role');
  if(role?.role!=='staff')return fail(403,'명상 관리자에서 이 계정의 스태프 지정을 확인해 주세요.');
  if(settings){stage='명상 일정 저장';return await saveSettings(admin,userId,settings);}
  stage='월요일 일정 불러오기';
  const {data,error}=await admin.from('vf_programs').select('*')
   .eq('is_visible',true).gt('starts_at',new Date().toISOString()).order('starts_at').limit(200);
  if(error)throw Error('programs');
  const programs=data.filter(program=>program.weekly_slot==='mon').map(({id,title,description,starts_at,weekly_slot,session_config,attendance_visibility})=>({id,title,description,starts_at,weekly_slot,session_config,attendance_visibility}));
  return reply(200,{programs});
 }catch{
  return fail(503,stage+' 중 연결이 끊겼습니다. 잠시 후 다시 시도해 주세요.');
 }
}
export default {fetch:handler};
