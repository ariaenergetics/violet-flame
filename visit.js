(async()=>{
 try{
  if(!window.supabase)return;
  const day=new Intl.DateTimeFormat('en-CA',{
   timeZone:'Asia/Seoul',
   year:'numeric',month:'2-digit',day:'2-digit'
  }).format(new Date());
  let id;
  try{
   const saved=JSON.parse(localStorage.getItem('vf-daily-visitor')||'null');
   id=saved?.day===day&&typeof saved?.id==='string'
    ?saved.id:crypto.randomUUID();
   localStorage.setItem('vf-daily-visitor',JSON.stringify({day,id}));
  }catch{
   id=crypto.randomUUID();
  }
  const c=window.supabase.createClient(VF_URL,VF_PUBLISHABLE_KEY,{
   auth:{
    persistSession:false,
    autoRefreshToken:false,
    detectSessionInUrl:false,
    storageKey:'vf-visit-session'
   }
  });
  await c.rpc('vf_record_visit',{p_visitor:id});
 }catch(e){}
})();
