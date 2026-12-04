import {validState,applyOps} from './progress.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function publicConfig(env){
  const url=new URL(env.SUPABASE_URL);
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Invalid Supabase URL');
  const key=env.SUPABASE_PUBLISHABLE_KEY;
  let safe=typeof key==='string'&&key.startsWith('sb_publishable_');
  if(!safe&&typeof key==='string'){try{safe=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon'}catch{}}
  if(!safe)throw Error('Only a Supabase publishable or legacy anon key is allowed');
  return {supabaseUrl:url.origin,supabaseKey:key,...(/^[\w.-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_CLIENT_ID||'')?{googleClientId:env.GOOGLE_CLIENT_ID}:{})};
}
export function createHandler(fetcher=fetch){return async function handle(request,env){
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
  let config;try{config=publicConfig(env)}catch{return json({error:'The owner needs to configure the Supabase project URL and publishable key.'},503)}
  if(url.pathname==='/api/config'&&request.method==='GET')return json(config);
  if(url.pathname!=='/api/progress')return json({error:'Not found.'},404);
  if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
  if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return json({error:'Invalid request origin.'},403);
  const authorization=request.headers.get('authorization');
  if(!authorization?.startsWith('Bearer '))return json({error:'Sign in with GitHub to sync your progress.'},401);
  const headers={apikey:config.supabaseKey,Authorization:authorization,'Content-Type':'application/json'};
  async function upstream(path,options={}){return fetcher(config.supabaseUrl+path,{...options,headers:{...headers,...options.headers},signal:AbortSignal.timeout(12000)})}
  try{
    const auth=await upstream('/auth/v1/user');
    if(!auth.ok)return json({error:auth.status>=500?'Sign-in service is temporarily unavailable.':'Your session expired. Sign in again.'},auth.status>=500?503:401);
    const user=await auth.json();if(!/^[0-9a-f-]{36}$/i.test(user.id||''))return json({error:'Invalid user identity.'},401);
    const allowed=await upstream('/rest/v1/rpc/path_is_allowed',{method:'POST',body:'{}'});
    if(!allowed.ok)return json({error:'The database is not ready. The owner needs to apply the setup SQL.'},503);
    if(await allowed.json()!==true)return json({error:'GitHub sign-in is required. If you already signed in with GitHub, the owner needs to apply the public-signup migration (002_open_github_signup.sql).'},403);
    const identity=user.identities?.find(i=>i.provider==='github')?.identity_data||{};
    const profile={username:identity.user_name||identity.preferred_username||'',name:identity.full_name||identity.name||identity.user_name||'Your workspace'};
    const filter=`user_id=eq.${encodeURIComponent(user.id)}`;
    async function read(){const r=await upstream(`/rest/v1/path_progress?${filter}&select=document,revision&limit=1`);if(!r.ok)throw Error('Database read failed');return (await r.json())[0]||null}
    const result=row=>json({userId:user.id,profile,state:row?.document||null,revision:row?.revision||0});
    if(request.method==='GET')return result(await read());
    if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Expected JSON.'},415);
    if(Number(request.headers.get('content-length')||0)>2000000)return json({error:'Update too large.'},413);
    let body;try{const raw=await request.text();if(raw.length>2000000)return json({error:'Update too large.'},413);body=JSON.parse(raw)}catch{return json({error:'Invalid JSON.'},400)}
    if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Invalid action.'},400);
    if(body.type==='initialize'){
      if(!validState(body.state))return json({error:'Invalid progress data.'},400);
      const r=await upstream('/rest/v1/path_progress?on_conflict=user_id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify({user_id:user.id,document:body.state,revision:1})});
      if(!r.ok)throw Error('Initialization failed');return result(await read());
    }
    if(body.type!=='patch')return json({error:'Invalid action.'},400);
    for(let retry=0;retry<6;retry++){
      const row=await read();if(!row)return json({error:'Initialize your dashboard first.'},409);
      let next;try{next=applyOps(row.document,body.ops)}catch{return json({error:'Invalid progress update.'},400)}
      const r=await upstream(`/rest/v1/path_progress?${filter}&revision=eq.${row.revision}`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({document:next,revision:row.revision+1,updated_at:new Date().toISOString()})});
      if(!r.ok)throw Error('Database write failed');const rows=await r.json();if(rows.length)return result(rows[0]);
    }
    return json({error:'Another device is saving. Retrying shortly.'},409);
  }catch{return json({error:'Cloud sync is temporarily unavailable. Your unsynced changes remain on this device.'},503)}
}}
export default {fetch:createHandler()};
