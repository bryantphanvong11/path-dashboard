import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=new URL('../',import.meta.url);
export const normalizeSQL=s=>String(s||'').replace(/\s+/g,' ').trim();
export const inspectionSQL=`select
 (select prosrc from pg_proc where oid=to_regprocedure('public.path_is_allowed()')) as definition,
 coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.path_progress')),false) as rls_enabled`;

export async function manageAccess({projectRef,token,migration,open=false,fetcher=fetch,log=console.log}){
 if(!/^[a-z0-9]{20}$/.test(projectRef))throw Error('Invalid Supabase project reference.');
 if(!token?.trim())throw Error('A Supabase personal access token is required. Never use the publishable key here.');
 const expected=migration.match(/as \$\$([\s\S]*?)\$\$/)?.[1];if(!expected)throw Error('The reviewed migration 002 could not be read.');
 async function request(path,method='GET',body){
  let r;try{r=await fetcher(`https://api.supabase.com/v1/projects/${projectRef}/${path}`,{method,headers:{Authorization:`Bearer ${token.trim()}`,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});}catch{throw Error('Could not reach Supabase. Check your connection and retry.');}
  if(!r.ok)throw Error(`Supabase ${method} ${path} returned HTTP ${r.status}. Check token expiry, project access and Auth/Database permissions.`);
  try{return await r.json();}catch{throw Error('Supabase returned an unexpected response.');}
 }
 let config=await request('config/auth');
 if(config.external_github_enabled!==true)throw Error('GitHub login is not enabled. Configure its existing OAuth credentials in Supabase Authentication first; this command never replaces them.');
 if(typeof config.disable_signup!=='boolean')throw Error('Supabase did not return a recognizable signup setting. No access settings were changed.');
 const inspect=async()=>{const rows=await request('database/query','POST',{query:inspectionSQL,read_only:true});if(!Array.isArray(rows)||!rows[0])throw Error('Could not inspect the existing Path database.');return rows[0];};
 let database=await inspect();
 if(database.rls_enabled!==true)throw Error('Path progress RLS is missing or disabled. No settings were changed; inspect the database before enabling access.');
 const isOpen=()=>normalizeSQL(database.definition)===normalizeSQL(expected);
 if(open){
  if(!isOpen()){await request('database/query','POST',{query:migration,read_only:false});log('Applied migration 002; existing progress and per-user RLS retained.');}
  else log('Public GitHub eligibility is already configured.');
  if(config.disable_signup){await request('config/auth','PATCH',{disable_signup:false});log('Enabled new user signups.');}
  config=await request('config/auth');database=await inspect();
 }
 const ready=config.external_github_enabled===true&&config.disable_signup===false&&isOpen()&&database.rls_enabled===true;
 log(`GitHub provider: ${config.external_github_enabled?'enabled':'disabled'}`);
 log(`New signups: ${config.disable_signup?'disabled':'enabled'}`);
 log(`Database access: ${isOpen()?'any verified GitHub user':'migration 002 needed'}`);
 log(`Progress RLS: ${database.rls_enabled?'enabled':'disabled'}`);
 if(!ready)throw Error('GitHub signup is not fully open. Run npm run access:open to apply migration 002 and enable signups.');
 return {ready:true};
}

export async function publicCheck({site,expectedSupabase,fetcher=fetch,log=console.log}){
 const origin=new URL(site);if(origin.protocol!=='https:'||origin.username||origin.password)throw Error('Use the HTTPS production site URL.');
 async function get(path){try{return await fetcher(new URL(path,origin),{redirect:'error',signal:AbortSignal.timeout(15000)});}catch{throw Error('Could not reach the published website. Confirm the URL and deploy from your Mac.');}}
 const page=await get('/');if(!page.ok)throw Error(`Website returned HTTP ${page.status}. Check the latest Cloudflare deployment.`);
 const response=await get('/api/config');if(!response.ok)throw Error(`Website configuration returned HTTP ${response.status}.`);
 let config;try{config=await response.json();}catch{throw Error('Website configuration is not valid JSON.');}
 if(config.supabaseUrl!==expectedSupabase)throw Error('Published site points at a different Supabase project. No settings were changed.');
 const progress=await get('/api/progress');if(progress.status!==401)throw Error(`Unsigned progress request returned ${progress.status}; expected 401. Check the Worker before sharing.`);
 log(`Website reachable: ${origin.origin}`);log('Signed-out progress access: blocked as expected.');
 log('A real second-account GitHub login is still required to verify OAuth and private workspace creation.');
}

export function hiddenToken(input=process.stdin,output=process.stdout){
 if(!input.isTTY||typeof input.setRawMode!=='function')throw Error('Run in an interactive Mac terminal, or supply SUPABASE_ACCESS_TOKEN through your existing secret manager.');
 output.write('Paste Supabase personal access token (hidden; not saved): ');
 return new Promise((resolve,reject)=>{let value='';const wasRaw=input.isRaw;input.setRawMode(true);input.resume();
  const finish=(error)=>{input.removeListener('data',onData);input.setRawMode(Boolean(wasRaw));input.pause();output.write('\n');error?reject(Error(error)):resolve(value.trim());};
  const onData=chunk=>{for(const c of chunk.toString()){
   if(c==='\u0003'){finish('Cancelled.');return;}
   if(c==='\r'||c==='\n'){finish();return;}
   if(c==='\u007f'||c==='\b')value=value.slice(0,-1);else if(c>=' '&&value.length<4096)value+=c;
  }};input.on('data',onData);
 });
}

export async function main(args=process.argv.slice(2)){
 const mode=args[0];if(!['check','open'].includes(mode)||args.slice(1).some(a=>!['--admin','--dry-run'].includes(a)))throw Error('Use npm run access:check [-- --admin] or npm run access:open [-- --dry-run].');
 const config=JSON.parse(await readFile(new URL('wrangler.jsonc',root),'utf8'));
 const supabase=new URL(config.vars.SUPABASE_URL);const projectRef=supabase.hostname.split('.')[0];
 const site='https://path-dashboard.bryantphanvong.workers.dev';
 console.log(`Path website: ${site}\nSupabase project: ${projectRef}`);
 const migration=await readFile(new URL('supabase/002_open_github_signup.sql',root),'utf8');
 if(args.includes('--dry-run')){console.log(mode==='open'?'Would verify GitHub/RLS, apply only migration 002 if needed, and enable new signups. No network requests or changes made.':'Would check the live website. Add --admin to inspect signup settings and migration. No network requests or changes made.');return;}
 if(mode==='open'||args.includes('--admin')){
  console.log(mode==='open'?'Opening self-service GitHub signup on this existing project; saved progress and private RLS stay intact.':'Inspecting signup settings without changing them.');
  const token=process.env.SUPABASE_ACCESS_TOKEN||await hiddenToken();
  await manageAccess({projectRef,token,migration,open:mode==='open'});
  console.log('Supabase access checks passed.');
 }else console.log('Public checks only. Use npm run access:check -- --admin to verify signup settings and database eligibility.');
 await publicCheck({site,expectedSupabase:supabase.origin});
 console.log(mode==='open'?'Access setup finished. Publish the latest code with npm run release.':'Website checks passed; this does not replace a real visitor login test.');
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===fileURLToPath(pathToFileURL(process.argv[1])))main().catch(e=>{console.error('Access setup stopped: '+e.message);process.exitCode=1;});
