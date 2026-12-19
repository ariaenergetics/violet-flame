import { createClient } from '@supabase/supabase-js';

const URL='https://hnubasckvtsrrlfiwrca.supabase.co';
const SITE='https://violetkorea.com';
const hallIds=new Set(["raphael","michael","gabriel","uriel","zadkiel","metatron","arcturian-team","arcturian-master","avalokiteshvara","ksitigarbha","manjushri","samantabhadra","maitreya","tara-21","shakyamuni","medicine-buddha","amitabha","vairocana","saint-germain","jesus","kuthumi","serapis-bey","padmasambhava","pleiadian-team","sirian-team","central-crystal"]);
const effects=new Set(['가슴','양손','전신','상공','중앙 수정체']);
const surrounds=new Set(['빛의 기둥','신성한 불꽃','빛의 구체','빛의 입자','신성기하학','없음']);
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
  !hallIds.has(config?.hall_id)||
  !/^#[0-9a-f]{6}$/i.test(config?.color||'')||
  !Number.isInteger(config?.strength)||config.strength<0||config.strength>100||
  !effects.has(config.effect)||
  !surrounds.has(config.surround))return null;
 return {p_program:body.p_program,p_title:body.p_title.trim(),p_description:body.p_description,p_visibility:body.p_visibility,
  p_config:{hall_id:config.hall_id,color:config.color,strength:config.strength,effect:config.effect,surround:config.surround}};
}

async function verifiedMember(admin,userId){
 // The single-use ticket was redeemed against the main site's current staff
 // grant. Check that the exact linked meditation account still exists.
 const {data:account,error:accountError}=await admin.auth.admin.getUserById(userId);
 if(accountError)throw Error('account');
 const user=account?.user;
 return user?.id===userId&&!user.is_anonymous&&user.app_metadata?.vf_nickname_member===true&&
  /^member-[a-f0-9-]{36}@violet-flame-rho\.vercel\.app$/.test(user.email||'');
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
  stage='명상 회원 인증';
  const key=process.env.SUPABASE_SECRET_KEY;
  if(!key)throw Error('staff_setup');
  const admin=createClient(URL,key,{auth:authOptions});
  if(!await verifiedMember(admin,userId))return fail(403,'이 명상 계정을 확인해 주세요.');
  // Do not promote this member in Supabase. The main-site grant authorizes
  // only this narrow Monday endpoint, separately from the standalone admin.
  const now=new Date().toISOString();
  if(settings){
   stage='명상 일정 저장';
   const {data,error}=await admin.from('vf_programs').update({
    title:settings.p_title,description:settings.p_description,
    session_config:settings.p_config,attendance_visibility:settings.p_visibility
   }).eq('id',settings.p_program).eq('is_visible',true).eq('weekly_slot','mon')
    .gt('starts_at',now).select('id').maybeSingle();
   if(error||!data)return fail(422,'명상 설정을 저장하지 못했습니다. 선택한 월요일 일정과 입력값을 확인해 주세요.');
   return reply(200,{ok:true});
  }
  stage='월요일 일정 불러오기';
  const {data,error}=await admin.from('vf_programs').select('id,title,description,starts_at,weekly_slot,session_config,attendance_visibility')
   .eq('is_visible',true).eq('weekly_slot','mon').gt('starts_at',now).order('starts_at').limit(100);
  if(error)throw Error('programs');
  return reply(200,{programs:data||[]});
 }catch{
  return fail(503,stage+' 중 연결이 끊겼습니다. 잠시 후 다시 시도해 주세요.');
 }
}
export default {fetch:handler};
