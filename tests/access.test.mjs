import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EventEmitter} from 'node:events';
import {manageAccess,publicCheck,hiddenToken} from '../scripts/access.mjs';
const migration=readFileSync(new URL('../supabase/002_open_github_signup.sql',import.meta.url),'utf8');
const expected=migration.match(/as \$\$([\s\S]*?)\$\$/)[1];
const projectRef='abcdefghijklmnopqrst';
function setup({open=false,github=true,rls=true,fail=false}={}){
 let definition=open?expected:'old invitation function',disabled=!open;
 const requests=[],logs=[];
 return {requests,logs,options:{projectRef,token:'test-secret-never-log',migration,log:s=>logs.push(s),fetcher:async(url,options)=>{
  requests.push({url,options});if(fail)return new Response('secret API details',{status:403});
  if(url.endsWith('/config/auth')){if(options.method==='PATCH')disabled=JSON.parse(options.body).disable_signup;return Response.json({external_github_enabled:github,disable_signup:disabled,external_github_secret:'never-log-provider-secret'});}
  const body=JSON.parse(options.body);
  if(body.read_only)return Response.json([{definition,rls_enabled:rls}]);
  assert.equal(body.query,migration);definition=expected;return Response.json([]);
 }}};
}
test('terminal access setup applies only migration 002 and changes only the signup switch',async()=>{
 const x=setup();assert.deepEqual(await manageAccess({...x.options,open:true}),{ready:true});
 const writes=x.requests.filter(r=>r.options.method==='PATCH'||r.options.method==='POST'&&!JSON.parse(r.options.body).read_only);
 assert.equal(writes.length,2);assert.deepEqual(JSON.parse(writes[1].options.body),{disable_signup:false});
 assert.ok(!x.logs.join('').includes('secret'));assert.ok(x.requests.every(r=>r.url.startsWith('https://api.supabase.com/v1/projects/'+projectRef+'/')));
});
test('repeat setup is idempotent; admin check never writes',async()=>{
 for(const open of [false,true]){const x=setup({open:true});await manageAccess({...x.options,open});assert.ok(x.requests.every(r=>r.options.method==='GET'||JSON.parse(r.options.body).read_only===true));}
 const x=setup();await assert.rejects(manageAccess(x.options),/access:open/);assert.ok(x.requests.every(r=>r.options.method==='GET'||JSON.parse(r.options.body).read_only));
});
test('missing GitHub provider, disabled RLS and invalid tokens fail before mutations or secret output',async()=>{
 for(const options of [{github:false},{rls:false},{fail:true}]){const x=setup(options);await assert.rejects(manageAccess({...x.options,open:true}),e=>!e.message.includes('secret'));assert.ok(x.requests.every(r=>r.options.method==='GET'||JSON.parse(r.options.body).read_only));}
 const x=setup();await assert.rejects(manageAccess({...x.options,token:''}),/personal access token/);assert.equal(x.requests.length,0);
});
test('website checks require matching project and signed-out 401, without claiming real OAuth is verified',async()=>{
 const logs=[],origin='https://path.example.test',supabase='https://example.supabase.co';
 const run=status=>publicCheck({site:origin,expectedSupabase:supabase,log:s=>logs.push(s),fetcher:async url=>url.pathname==='/api/config'?Response.json({supabaseUrl:supabase}):new Response('',{status:url.pathname==='/api/progress'?status:200})});
 await run(401);assert.match(logs.join(' '),/second-account/);await assert.rejects(run(200),/expected 401/);
 await assert.rejects(publicCheck({site:origin,expectedSupabase:supabase,log(){},fetcher:async()=>new Response('',{status:503})}),/HTTP 503/);
});
test('terminal token prompt never echoes typed bytes and restores terminal state on completion/cancel',async()=>{
 for(const cancel of [false,true]){
  const input=new EventEmitter();input.isTTY=true;input.isRaw=false;input.setRawMode=value=>input.isRaw=value;input.resume=()=>{};input.pause=()=>{};
  let output='';const promise=hiddenToken(input,{write:s=>output+=s});input.emit('data',Buffer.from('secret-token'+(cancel?'\u0003':'\r')));
  if(cancel)await assert.rejects(promise,/Cancelled/);else assert.equal(await promise,'secret-token');
  assert.ok(!output.includes('secret-token'));assert.equal(input.isRaw,false);assert.equal(input.listenerCount('data'),0);
 }
});
