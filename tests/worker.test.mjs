import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHandler,publicConfig} from '../worker/index.mjs';
const userId='11111111-1111-4111-8111-111111111111',origin='https://path.account.workers.dev';
const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test',ASSETS:{fetch:async()=>new Response('asset')}};
const seed=()=>({version:1,username:'bryantphanvong11',goal:10,tasks:[],sessions:[],projects:[],reviews:{}});
function setup(){let row=null,allowed=true,verified=true,conflict=false;const requests=[];
const handle=createHandler(async(url,options)=>{requests.push({url,options});const u=new URL(url);if(u.pathname==='/auth/v1/user')return Response.json(verified?{id:userId,identities:[{provider:'github',identity_data:{user_name:'bryantphanvong11'}}]}:{error:'expired'},{status:verified?200:401});if(u.pathname.endsWith('/path_is_allowed'))return Response.json(allowed);
assert.equal(options.headers.Authorization,'Bearer test-token');
if(options.method==='POST'){row??={document:JSON.parse(options.body).document,revision:1};return new Response(null,{status:201})}
if(options.method==='PATCH'){const next=JSON.parse(options.body);if(conflict){conflict=false;row.document.goal=17;row.revision++;return Response.json([])}if(u.searchParams.get('revision')!=='eq.'+row.revision)return Response.json([]);row=next;return Response.json([row])}return Response.json(row?[row]:[])});
return {handle,requests,setAllowed:v=>allowed=v,setVerified:v=>verified=v,conflict:()=>conflict=true,row:()=>row}}
function request(body,options={}){return new Request(origin+'/api/progress',{method:body?'POST':'GET',headers:{Authorization:'Bearer test-token',Origin:origin,'Content-Type':'application/json',...options},body:body?JSON.stringify(body):undefined})}
test('missing bearer and expired sessions cannot access data',async()=>{const x=setup();assert.equal((await x.handle(new Request(origin+'/api/progress'),env)).status,401);x.setVerified(false);assert.equal((await x.handle(request(),env)).status,401);assert.equal(x.requests.length,1)});
test('a failed GitHub eligibility gate is rejected before database reads',async()=>{const x=setup();x.setAllowed(false);assert.equal((await x.handle(request(),env)).status,403);assert.equal(x.requests.length,2)});
test('CSRF rejects cross-origin requests before authentication',async()=>{const x=setup();assert.equal((await x.handle(request({type:'initialize',state:seed()},{Origin:'https://other.example'}),env)).status,403);assert.equal(x.requests.length,0)});
test('initialization and subsequent reads use verified user scope',async()=>{const x=setup();let r=await x.handle(request({type:'initialize',state:seed(),userId:'attacker-supplied'}),env);assert.equal(r.status,200);assert.equal((await r.json()).userId,userId);const insert=x.requests.find(r=>r.options.method==='POST'&&!r.url.endsWith('/path_is_allowed'));assert.equal(JSON.parse(insert.options.body).user_id,userId);assert.deepEqual((await (await x.handle(request(),env)).json()).state,seed())});
test('concurrent writes retry against latest database revision',async()=>{const x=setup();await x.handle(request({type:'initialize',state:seed()}),env);x.conflict();const r=await x.handle(request({type:'patch',ops:[{type:'add',collection:'sessions',id:'s1',value:{id:'s1',topic:'Study',date:'2026-11-25',minutes:30}}]}),env);assert.equal(r.status,200);const data=await r.json();assert.equal(data.state.goal,17);assert.equal(data.state.sessions.length,1);assert.equal(data.revision,3)});
test('public configuration refuses private keys',()=>{assert.throws(()=>publicConfig({...env,SUPABASE_PUBLISHABLE_KEY:'sb_secret_never-expose'}));const secret='x.'+btoa(JSON.stringify({role:'service_role'}))+'.x';assert.throws(()=>publicConfig({...env,SUPABASE_PUBLISHABLE_KEY:secret}));assert.equal(publicConfig(env).supabaseKey,'sb_publishable_test')});
test('invalid patches never reach database write',async()=>{const x=setup();await x.handle(request({type:'initialize',state:seed()}),env);const r=await x.handle(request({type:'patch',ops:[{type:'setting',key:'goal',value:-1}]}),env);assert.equal(r.status,400);assert.equal(x.row().document.goal,10)});

test('Google configuration is optional and exposes only a validated public client ID',()=>{
 assert.equal(publicConfig(env).googleClientId,undefined);
 assert.equal(publicConfig({...env,GOOGLE_CLIENT_ID:'123-web.apps.googleusercontent.com'}).googleClientId,'123-web.apps.googleusercontent.com');
 assert.equal(publicConfig({...env,GOOGLE_CLIENT_ID:'not-a-public-client-id'}).googleClientId,undefined);
});
