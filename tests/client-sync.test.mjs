import {renderJourneyCard} from '../public/city-journey.mjs';
import {citySceneKey,chapterProgress} from '../public/city-tour.mjs';
import {createConnections,renderConnections,agendaView,validGoogleClientId} from '../public/connections.mjs';
import {createReadmeLoader} from '../public/github-projects.mjs';
import {buildCityModel} from '../public/city-model.mjs';
import {renderOverview} from '../public/overview.mjs';
import {weekBounds} from '../public/weekly-overview.mjs';
import {createStudyTimer,formatDuration,sessionSeconds} from '../public/study-timer.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {diff,applyOps,validState} from '../worker/progress.mjs';
const seed=()=>({version:1,username:'bryantphanvong11',goal:10,tasks:[{id:'existing-task',title:'Practice Java',category:'Study',date:'2026-11-25',done:false}],sessions:[],projects:[],reviews:{}});
function server(initial=null){return {state:initial,fail:false,async fetch(url,options={}){if(url.startsWith('https://api.github.com/'))return {ok:true,json:async()=>[]};if(this.fail)throw Error('Network offline');if(options.body){const body=JSON.parse(options.body);if(body.type==='initialize')this.state??=structuredClone(body.state);if(body.type==='patch')this.state=applyOps(this.state,body.ops)}return {ok:true,json:async()=>({userId:'user-a',state:structuredClone(this.state),revision:1})}}}}
const code=readFileSync(new URL('../public/app.js',import.meta.url),'utf8').replace(/^import .*\n/gm,'');
function device(api,legacy=null,cached=null,profile={name:'Bryant',username:'bryantphanvong11'}){let clock=Date.now();const events=new Map();const store=new Map(cached|| (legacy?[['path-bryant-v1',JSON.stringify(legacy)]]:[])),elements=new Map();function element(){return {textContent:'',innerHTML:'',hidden:true,inert:true,tagName:'DIV',setAttribute(){},removeAttribute(){},classList:{toggle(){}},style:{},replaceChildren(){},append(){}}}const context=vm.createContext({console,renderJourneyCard,citySceneKey,chapterProgress,createConnections,renderConnections,agendaView,validGoogleClientId,clearTimeout(){},Date,Map,Set,JSON,Number,Object,Array,String,Math,Promise,RegExp,Error,structuredClone,crypto:webcrypto,diff,applyOps,validState,createStudyTimer:options=>createStudyTimer({...options,now:()=>clock}),formatDuration,sessionSeconds,renderOverview,weekBounds,buildCityModel,createReadmeLoader,navigator:{},location:{hash:'',reload(){}},document:{documentElement:{dataset:{theme:'light'}},addEventListener(name,fn){events.set(name,fn)},hidden:false,activeElement:{tagName:'BODY'},querySelector(s){if(s==='dialog[open]')return null;if(!elements.has(s))elements.set(s,element());return elements.get(s)},querySelectorAll(){return []},createElement:element},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},window:{addEventListener(name,fn){events.set(name,fn)}},setInterval(){},setTimeout(){},authFetch:api.fetch.bind(api),viewer:profile,fetch:api.fetch.bind(api),URL,Blob,confirm:()=>true});vm.runInContext(code,context);return {store,elements,events,advance(ms){clock+=ms},run:s=>vm.runInContext(s,context)}}
async function settled(){for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r))}
test('first device imports legacy progress without deleting its original backup',async()=>{const legacy=seed();legacy.goal=12;const api=server(),d=device(api,legacy);await settled();assert.equal(d.run('ready'),true);assert.equal(api.state.goal,12);assert.equal(api.state.tasks[0].id,'existing-task');assert.equal(JSON.parse(d.store.get('path-bryant-v1')).goal,12);assert.equal(d.elements.get('#sync-status').textContent,'Synced across devices')});
test('second device merges legacy records while preserving existing cloud settings',async()=>{const cloud=seed();cloud.goal=15;const legacy=seed();legacy.tasks.push({...legacy.tasks[0],id:'legacy-only'});const api=server(cloud),d=device(api,legacy);await settled();assert.equal(api.state.goal,15);assert.equal(api.state.tasks.length,2);assert.equal(d.run('pending.length'),0)});
test('offline edits are kept and sent after reconnecting',async()=>{const api=server(seed()),d=device(api);await settled();api.fail=true;d.run('state.goal=14;save()');await settled();assert.equal(d.run('pending.length'),1);assert.equal(api.state.goal,10);const cache=JSON.parse(d.store.get('path-cloud-user-a'));assert.equal(cache.pending.length,1);assert.equal(cache.state.goal,14);api.fail=false;await d.run('flush()');await settled();assert.equal(api.state.goal,14);assert.equal(d.run('pending.length'),0)});
test('two device clients load shared progress and merge distinct edits',async()=>{const api=server(seed()),a=device(api),b=device(api);await settled();a.run('state.tasks[0].done=true;save()');await settled();b.run('state.goal=18;save()');await settled();await a.run('refreshCloud()');assert.equal(api.state.tasks[0].done,true);assert.equal(api.state.goal,18);assert.equal(a.run('state.goal'),18);assert.equal(b.run('state.tasks[0].done'),true)});

test('timer checkpoints survive offline closure and reopen stopped without adding closed time',async()=>{
 const api=server(seed()),a=device(api);await settled();api.fail=true;
 a.run("timer.start('Java')");a.advance(12500);a.run('timer.checkpoint()');
 assert.equal(JSON.parse(a.store.get('path-cloud-user-a')).state.sessions[0].seconds,12);
 a.events.get('pagehide')();await settled();assert.equal(a.run('timer.running'),false);
 const b=device(api,null,[...a.store]);api.fail=false;await b.run('boot()');await settled();
 assert.equal(b.run('timer.running'),false);assert.equal(api.state.sessions[0].seconds,12);
 b.advance(600000);b.run('timer.checkpoint()');assert.equal(b.run('state.sessions[0].seconds'),12);
});
test('manual Stop flushes previously checkpointed seconds even with no new whole second',async()=>{
 const api=server(seed()),a=device(api);await settled();
 a.run("timer.start('Java')");a.advance(3100);a.run('timer.checkpoint()');
 assert.equal(api.state.sessions.length,0);a.run('stopTimer()');await settled();
 assert.equal(api.state.sessions[0].seconds,3);assert.equal(a.run('pending.length'),0);
});

test('timer controls appear only on My study plan while navigating keeps a session running',async()=>{
 const api=server(seed()),a=device(api);await settled();
 for(const route of ['overview','projects','github','review']){
   a.run(`location.hash='#${route}';render()`);
   assert.equal(a.elements.get('#app').innerHTML.includes('id="study-timer"'),false);
 }
 a.run("location.hash='#plan';render()");
 assert.equal(a.elements.get('#app').innerHTML.includes('id="study-timer"'),true);
 a.run("timer.start('Java');location.hash='#overview';render()");
 a.advance(5100);a.run('timer.checkpoint()');assert.equal(a.run('timer.running'),true);
 assert.equal(a.run('state.sessions[0].seconds'),5);
 assert.equal(a.elements.get('#app').innerHTML.includes('progress-city'),true);
});


test('native journey updates and identical cloud refresh keep the mounted renderer alive',async()=>{
 const api=server(seed()),d=device(api);await settled();
 d.run(`let disposed=0,updates=0;updateCityUI=()=>{updates++};cityScene={dispose(){disposed++},cameraState(){return {}}};citySignature=citySceneKey(currentCityModel(),'light');location.hash='#overview';render();render();`);
 assert.equal(d.run('disposed'),0);assert.equal(d.run('updates'),2);
 await d.run('refreshCloud()');assert.equal(d.run('disposed'),0);assert.equal(d.run('updates'),3);
 d.run(`location.hash='#plan';render()`);assert.equal(d.run('disposed'),1);
});

test('a late Apple file read cannot restore private events after sign-out',async()=>{
 const d=device(server(seed()));await settled();
 d.run(`let releaseApple;readAppleCalendar=()=>new Promise(resolve=>releaseApple=resolve);const file=$('#apple-calendar-file');file.files=[{name:'Private.ics'}];bindConnections();file.onchange();`);
 d.events.get('path-before-signout')();
 d.run(`releaseApple({items:[{id:'private',title:'Private event',start:'2026-12-05T00:00:00Z'}],partial:false})`);await settled();
 assert.equal(d.run('connections.state.apple.items.length'),0);
 assert.ok([...d.store.values()].every(value=>!value.includes('Private event')));
});

test('a new GitHub visitor starts with their own profile and no owner sample or legacy data',async()=>{
 const api=server(),d=device(api,seed(),null,{name:'New Visitor',username:'new-visitor'});await settled();
 assert.equal(d.run('ready'),true);assert.equal(api.state.username,'new-visitor');
 assert.deepEqual(api.state.tasks,[]);assert.deepEqual(api.state.projects,[]);assert.deepEqual(api.state.sessions,[]);
 assert.equal(JSON.parse(d.store.get('path-bryant-v1')).tasks[0].id,'existing-task');
});
