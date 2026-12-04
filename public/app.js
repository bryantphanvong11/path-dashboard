import {readAppleCalendar} from '/apple-calendar.mjs';
import {renderJourneyCard} from '/city-journey.mjs';
import {citySceneKey,chapterProgress} from '/city-tour.mjs';
import {createConnections,renderConnections,agendaView,validGoogleClientId} from '/connections.mjs';
import {createReadmeLoader} from '/github-projects.mjs';
import {authFetch,viewer} from '/auth.js';
import {diff,applyOps,validState} from '/progress.mjs';
import {createStudyTimer,formatDuration,sessionSeconds} from '/study-timer.mjs';
import {renderOverview} from '/overview.mjs';
import {weekBounds} from '/weekly-overview.mjs';
import {buildCityModel,renderCityOverview} from '/city-model.mjs';
const $=s=>document.querySelector(s),key='path-bryant-v1';
const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const shift=(n,base=new Date())=>{let d=new Date(base);d.setDate(d.getDate()+n);return d};
const weekStart=()=>{let d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));d.setHours(0,0,0,0);return day(d)};
const initial={version:1,username:'bryantphanvong11',goal:10,tasks:[{id:crypto.randomUUID(),title:'Practice Java Comparable & interfaces',category:'Java fundamentals',date:day(),done:false},{id:crypto.randomUUID(),title:'Build the next step of Item Finder',category:'Project work',date:day(),done:false},{id:crypto.randomUUID(),title:'Review one SWE internship opportunity',category:'Career',date:day(),done:false}],sessions:[],projects:[{id:crypto.randomUUID(),title:'Item Finder',description:'Use an iPhone camera and a local model to locate everyday objects.',status:'Building',next:'Test item detection on the same Wi-Fi.',tags:'Computer vision · Local AI'},{id:crypto.randomUUID(),title:'HVAC intake agent',description:'A free, local assistant that collects and routes customer service requests.',status:'Building',next:'Test unsupported requests and intake edge cases.',tags:'Python · Automation'},{id:crypto.randomUUID(),title:'Token Tracker',description:'Track local model usage and tokens per second in a browser overlay.',status:'Ideas',next:'Explore Ollama timing and token metrics.',tags:'Browser extension · Ollama'}],reviews:{}};
let state;try{state=JSON.parse(localStorage.getItem(key))||structuredClone(initial)}catch{state=structuredClone(initial)}let gh={repos:[],events:[],status:'loading',loaded:null},page='overview';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let account=null, pending=[], baseline=structuredClone(state), saving=false, ready=false, lastSync=null;
const legacy=(()=>{if(viewer?.username!=='bryantphanvong11')return null;try{const data=JSON.parse(localStorage.getItem(key));return validState(data)?data:null}catch{return null}})();
const cacheKey=()=>`path-cloud-${account}`;
function persist(){if(!account)return;try{localStorage.setItem(cacheKey(),JSON.stringify({state,pending}))}catch{toast('Device storage is full. Please export a backup.')}}
function syncLabel(label,error=false){const b=$('#sync-status');b.textContent=label;b.classList.toggle('sync-error',error)}
function save(defer=false){if(!ready)return;const ops=diff(baseline,state);pending.push(...ops);baseline=structuredClone(state);persist();if(ops.length){syncLabel('Saving…');if(!defer)void flush()}}
async function api(body,keepalive=false){const response=await authFetch('/api/progress',{method:body?'POST':'GET',keepalive,credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});let data;try{data=await response.json()}catch{throw Error('Cloud connection unavailable. Your device backup is preserved.')}if(!response.ok)throw Error(data.error||'Cloud connection unavailable.');return data}
function showBanner(message,failed=false){const banner=$('#sync-banner');banner.hidden=false;banner.className=failed?'sync-warning':'';banner.replaceChildren();const span=document.createElement('span');span.textContent=message;banner.append(span);const b=document.createElement('button');b.className='text-button';b.textContent='Retry sync';b.onclick=()=>ready?refreshCloud():boot();banner.append(b)}
function setRemote(data){state=pending.length?applyOps(data.state,pending):data.state;baseline=structuredClone(state);lastSync=new Date();persist()}
async function flush(keepalive=false){if(saving||!ready||!pending.length)return;saving=true;syncLabel('Saving…');try{while(pending.length){const batch=pending.slice();const data=await api({type:'patch',ops:batch},keepalive);pending.splice(0,batch.length);setRemote(data)}syncLabel('Synced across devices');$('#sync-banner').hidden=true;if(!document.querySelector('dialog[open]')&&!['TEXTAREA','INPUT'].includes(document.activeElement?.tagName))render()}catch(e){syncLabel('Saved locally · sync pending',true);showBanner(e.message+' Changes will retry automatically.',true)}finally{saving=false}}
async function refreshCloud(){if(!ready||saving)return;if(pending.length)return flush();if(document.querySelector('dialog[open]')||['TEXTAREA','INPUT','SELECT'].includes(document.activeElement?.tagName))return;try{const data=await api();if(data.userId!==account){location.reload();return}if(!data.state)return;setRemote(data);syncLabel('Synced across devices');$('#sync-banner').hidden=true;render()}catch(e){syncLabel('Offline · device backup kept',true);showBanner(e.message,true)}}
async function boot(){syncLabel('Connecting to cloud…');try{let data=await api();account=data.userId;let cached;try{cached=JSON.parse(localStorage.getItem(cacheKey()))}catch{};pending=Array.isArray(cached?.pending)?cached.pending:[];
if(!data.state){const seed=viewer?.username==='bryantphanvong11'?initial:{...initial,username:viewer?.username||'bryantphanvong11',tasks:[],projects:[]};data=await api({type:'initialize',state:legacy||seed})}
if(!validState(data.state))throw Error('Cloud progress could not be read. Your device data is preserved.');
if(legacy&&!localStorage.getItem(`path-migrated-${account}`)){
const current=applyOps(data.state,pending),merged=structuredClone(current);
for(const col of ['tasks','sessions','projects']){const ids=new Set(merged[col].map(x=>x.id));for(const item of legacy[col])if(!ids.has(item.id))merged[col].push(item)}
for(const [week,review] of Object.entries(legacy.reviews))if(!merged.reviews[week])merged.reviews[week]=review;
pending.push(...diff(current,merged));persist();localStorage.setItem(`path-migrated-${account}`,'1');
}
setRemote(data);ready=true;$('#app').inert=false;$('#sync-banner').hidden=true;render();syncLabel(pending.length?'Saving device progress…':'Synced across devices');void loadGitHub();if(pending.length)void flush();
}catch(e){syncLabel('Cloud connection needed',true);showBanner(e.message+' Reconnect to load your progress. Your existing device data has not been changed.',true);$('#app').inert=true}}
const readmeLoader=createReadmeLoader({storage:localStorage,fetcher:fetch});
let citySignature=null,cityScrollCleanup=null,cityJourneyProgress=0;

let cityView='city',citySelection='study',cityAnimate=false,cityScene=null,cityGeneration=0;
let selectedWeekDay=day();
let latestMail=null,mailPreviewTimeout=null,appleImportEpoch=0,defaultGoogleClientId='';
const connections=createConnections({onChange(snapshot){if(snapshot.gmail.status==='disconnected'){latestMail=null;clearTimeout(mailPreviewTimeout);for(const id of ['#mail-title','#mail-from','#mail-snippet']){const el=$(id);if(el)el.textContent='';}const link=$('#mail-source');if(link)link.removeAttribute?.('href');$('#mail-dialog')?.close?.();}if(ready&&!document.querySelector('dialog[open]'))render();},onMail(item){latestMail=item;}});
async function configureConnections(){
 try{const response=await fetch('/api/config',{cache:'no-store'});if(response.ok){const config=await response.json();defaultGoogleClientId=config.googleClientId||'';}}catch{}
 let override='';try{override=localStorage.getItem('path-google-client-id')||'';}catch{}
 connections.configure(validGoogleClientId(override)?override:defaultGoogleClientId);if(ready&&page==='connections')render();
}

function openMail(item,visit=false){
 if(!item)return;
 const show=()=>{document.querySelector('#mail-title').textContent=item.title;document.querySelector('#mail-from').textContent=item.from;document.querySelector('#mail-snippet').textContent=item.snippet||'Open this message in Gmail to read the full email.';document.querySelector('#mail-source').href=item.url;document.querySelector('#mail-dialog').showModal();};
 clearTimeout(mailPreviewTimeout);
 show();
}
function bindConnections(){
 const setup=$('#google-client-form');if(setup)setup.onsubmit=async e=>{e.preventDefault();const id=$('#google-client-id').value.trim();if(!validGoogleClientId(id))return toast('Enter the public client ID ending in .apps.googleusercontent.com, not a client secret.');try{localStorage.setItem('path-google-client-id',id);}catch{}connections.configure(id);render();try{await connections.prepare();if(page==='connections')render();toast('Google is ready. Select Connect for Calendar or Gmail.');}catch(e){toast(e.message);}};
 const reset=$('#google-client-reset');if(reset)reset.onclick=()=>{try{localStorage.removeItem('path-google-client-id');}catch{}connections.configure(defaultGoogleClientId);render();};
 const file=$('#apple-calendar-file');if(file)file.onchange=async()=>{
  const selected=file.files?.[0];if(!selected)return;const epoch=++appleImportEpoch;const status=$('#apple-import-status');if(status)status.textContent='Reading calendar on this device…';
  try{const result=await readAppleCalendar(selected);if(epoch!==appleImportEpoch)return;connections.importApple(result,selected.name);toast(result.items.length?`${result.items.length} upcoming Apple calendar events imported.`:'Calendar imported. No events found in the next 30 days.');}
  catch(e){if(epoch===appleImportEpoch){if(status?.isConnected)status.textContent=e.message;toast(e.message);}}finally{file.value='';}
 };
 const remove=$('#apple-calendar-remove');if(remove)remove.onclick=()=>{appleImportEpoch++;connections.removeApple();};
 document.querySelectorAll('[data-connect]').forEach(b=>b.onclick=async()=>{try{if(!connections.prepared){await connections.prepare();render();toast('Ready. Select Connect to open Google.');}else connections.connect(b.dataset.connect);}catch(e){toast(e.message);}});
 document.querySelectorAll('[data-refresh-service]').forEach(b=>b.onclick=()=>connections.refresh(b.dataset.refreshService));
 document.querySelectorAll('[data-disconnect]').forEach(b=>b.onclick=()=>{if(b.dataset.disconnect==='gmail')latestMail=null;connections.disconnect(b.dataset.disconnect);});
 document.querySelectorAll('[data-open-mail]').forEach(b=>b.onclick=()=>openMail(connections.state.gmail.items.find(m=>m.id===b.dataset.openMail)));
}
setInterval(()=>{if(ready&&!document.hidden&&connections.hasSession('calendar'))void connections.refresh('calendar');},300000);
setInterval(()=>{if(ready&&!document.hidden&&connections.hasSession('gmail'))void connections.refresh('gmail');},120000);
document.addEventListener('path-appearance',()=>{if(ready)render();});

let commitFeed={items:[],total:null,status:'loading',incomplete:false};
let releaseTimerLock=null;
const timer=createStudyTimer({onCheckpoint(record){
  const existing=state.sessions.find(s=>s.id===record.id);
  if(existing)Object.assign(existing,record);else state.sessions.push(record);
  save(true);
}});
let timerDraft='';
function timerCard(){return `<section class="card study-timer" id="study-timer"><div class="card-title"><h2>Study timer</h2><span class="pill green" id="timer-status">${timer.running?'Running':'Stopped'}</span></div><p class="hint">Start a focused session. Stop it yourself, or close this page to end it. Switching tabs keeps it running.</p><label class="field">What are you studying?<input id="timer-topic" maxlength="500" value="${esc(timer.running?timer.topic:timerDraft)}" ${timer.running?'disabled':''} placeholder="e.g. Java interfaces"></label><div class="timer-controls"><output id="timer-elapsed" aria-label="Elapsed study time">${formatDuration(timer.elapsed)}</output><button class="primary" id="timer-start" ${timer.running?'hidden':''}>Start timer</button><button class="secondary" id="timer-stop" ${timer.running?'':'hidden'}>Stop and save</button></div><p class="hint">Saved on this device every second; cloud sync runs every 30 seconds and when you stop. Reopening always starts stopped.</p></section>`}
function stopTimer(){timer.stop();releaseTimerLock?.();releaseTimerLock=null;save();void flush();render();}
function bindTimer(){
  const input=$('#timer-topic');if(!input)return;
  input.oninput=()=>{timerDraft=input.value};
  $('#timer-start').onclick=async()=>{
    if(!ready||timer.running)return;
    const topic=input.value.trim();if(!topic||topic.length>500)return toast('Enter a study topic (up to 500 characters).');
    if(state.sessions.length>=4990)return toast('Export a backup and remove some older sessions before starting.');
    const start=()=>{timer.start(topic);timerDraft=topic;render()};
    if(navigator.locks){
      await navigator.locks.request(`path-study-timer-${account}`,{ifAvailable:true},async lock=>{
        if(!lock)return toast('A study timer is already running in another tab on this device.');
        await new Promise(resolve=>{releaseTimerLock=resolve;start()});
      });
    }else start();
  };
  $('#timer-stop').onclick=stopTimer;
}
setInterval(()=>{if(timer.running){timer.checkpoint();const output=$('#timer-elapsed');if(output)output.textContent=formatDuration(timer.elapsed);}},1000);
// Save the current checkpoint before leaving; pending operations survive a failed final request.
window.addEventListener('pagehide',()=>{clearTimeout(mailPreviewTimeout);releaseCity();if(timer.running){timer.stop();releaseTimerLock?.();releaseTimerLock=null;save(true);void flush(true);}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&timer.running){timer.checkpoint();void flush(true);}});
window.addEventListener('pageshow',()=>{if(ready)render();});
setInterval(()=>{if(ready&&pending.length)void flush();},30000);
document.addEventListener('path-before-signout',()=>{if(timer.running)stopTimer();latestMail=null;appleImportEpoch++;connections.clear();});
$('#sync-status').onclick=()=>ready?refreshCloud():boot();
window.addEventListener('online',()=>ready?refreshCloud():boot());
window.addEventListener('focus',()=>{if(ready)void refreshCloud()});
setInterval(()=>{if(!document.hidden&&ready)void refreshCloud()},30000);

function toast(t){$('#toast').textContent=t;$('#toast').style.display='block';setTimeout(()=>$('#toast').style.display='none',3500)}
const weekSessions=()=>state.sessions.filter(s=>s.date>=weekStart()&&s.date<=day());
const totalMinutes=()=>weekSessions().reduce((n,s)=>n+s.minutes,0);
const todayTasks=()=>state.tasks.filter(t=>t.date===day());
function streak(){let dates=new Set([...state.sessions.map(s=>s.date),...state.tasks.filter(t=>t.done).map(t=>t.date)]);let n=0,d=dates.has(day())?new Date():shift(-1);while(dates.has(day(d))){n++;d=shift(-1,d)}return n}
function intro(title,sub,button='Study timer',action='session'){return `<div class="intro"><div><div class="eyebrow">${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</div><h1>${title}</h1><p class="sub">${sub}</p></div><button class="primary" data-action="${action}">+ ${button}</button></div>`}
function stats(){const t=todayTasks(),done=t.filter(t=>t.done).length;return `<div class="stats"><div class="stat"><div class="stat-top">Study time this week <span class="stat-icon">◷</span></div><div class="number">${formatDuration(Math.round(totalMinutes()*60))} <span>/ ${state.goal} hrs</span></div><div class="stat-foot">${Math.round(totalMinutes()/60/state.goal*100)}% of your weekly goal</div></div><div class="stat"><div class="stat-top">Today's priorities <span class="stat-icon">☑</span></div><div class="number">${done} <span>/ ${t.length} complete</span></div><div class="stat-foot">One focused task at a time</div></div><div class="stat"><div class="stat-top">Projects in motion <span class="stat-icon">▦</span></div><div class="number">${state.projects.filter(p=>p.status==='Building').length} <span>active projects</span></div><div class="stat-foot">Turn what you learn into something real</div></div><div class="stat"><div class="stat-top">Consistency streak <span class="stat-icon">♧</span></div><div class="number">${streak()} <span>days</span></div><div class="stat-foot">Study or finish a priority to keep going</div></div></div>`}
function tasks(list){return list.length?list.map(t=>`<div class="task ${t.done?'done':''}"><input type="checkbox" aria-label="Complete ${esc(t.title)}" data-task="${t.id}" ${t.done?'checked':''}><div class="task-body"><div class="task-title">${esc(t.title)}</div><div class="task-meta">${esc(t.category)} · ${t.date===day()?'Today':esc(t.date)}</div></div><span class="pill">${esc(t.category)}</span><button class="icon-button" data-delete-task="${t.id}" aria-label="Delete task">×</button></div>`).join(''):'<div class="empty">A little room to focus. Add your first priority.</div>'}
function taskCard(){let t=todayTasks(),d=t.filter(x=>x.done).length;return `<section class="card"><div class="card-title"><h2>Today's focus</h2><button class="text-button" data-action="task">+ Add priority</button></div><p class="hint">A clear plan makes it easier to get started.</p>${tasks(t)}<div class="progress-track"><span style="width:${t.length?d/t.length*100:0}%"></span></div><div class="progress-caption"><span>${d} of ${t.length} priorities complete</span><span>${t.length?Math.round(d/t.length*100):0}%</span></div></section>`}
function chart(){let mon=new Date(weekStart()+'T12:00:00');return `<section class="card"><div class="card-title"><h2>Your weekly rhythm</h2><span class="pill">THIS WEEK</span></div><p class="hint">Show up. Put in the time. Build momentum.</p><div class="chart">${Array.from({length:7},(_,i)=>{let dt=day(shift(i,mon)),m=state.sessions.filter(s=>s.date===dt).reduce((a,s)=>a+s.minutes,0),max=Math.max(120,...Array.from({length:7},(_,j)=>state.sessions.filter(s=>s.date===day(shift(j,mon))).reduce((a,s)=>a+s.minutes,0)));return `<div class="bar-group" title="${dt}: ${formatDuration(Math.round(m*60))}"><div class="bar ${dt===day()?'today':''}" style="height:${Math.max(3,m/max*110)}px"></div><small>${['M','T','W','T','F','S','S'][i]}</small></div>`}).join('')}</div><div class="chart-legend"><b>${formatDuration(Math.round(totalMinutes()*60))}</b> invested in your future this week</div></section>`}
function projectRows(){return state.projects.slice(0,3).map((p,i)=>`<div class="project-row"><div class="project-icon">${['◎','⌁','⌘'][i%3]}</div><div class="project-body"><h3>${esc(p.title)}</h3><p>${esc(p.tags)}</p></div><span class="pill ${p.status==='Building'?'green':p.status==='Shipped'?'gold':''}">${esc(p.status)}</span></div>`).join('')}
function gitCard(){let days=Array.from({length:140},(_,i)=>day(shift(i-139))),counts={};gh.events.forEach(e=>{let d=e.created_at.slice(0,10);counts[d]=(counts[d]||0)+1});return `<section class="card"><div class="card-title"><h2>Keep shipping</h2><a class="text-button" href="#github">View GitHub</a></div><p class="hint">${gh.status==='ready'?'Public activity · @'+esc(state.username):gh.status==='loading'?'Connecting to GitHub…':'GitHub unavailable · try refreshing'}</p><div class="heatmap">${days.map(d=>`<i title="${d}: ${counts[d]||0} public events" class="${counts[d]?'level'+Math.min(3,counts[d]):''}"></i>`).join('')}</div><div class="split-footer"><span>Last 20 weeks · recent events only</span><span>Less ░ ▒ ▓ More</span></div><p class="hint" style="margin-bottom:0">${gh.status==='ready'?`${gh.events.length} recent public events · ${gh.repos.length} repositories loaded`:'Your progress never depends on a perfect commit streak.'}</p></section>`}
function render(){
 const route=location.hash.slice(1)||'overview';
 if(route==='overview'&&cityView==='city'&&cityScene){const model=currentCityModel();if(citySignature===citySceneKey(model,document.documentElement?.dataset.theme)){updateCityUI(model);return;}}
 clearTimeout(mailPreviewTimeout);releaseCity();page=location.hash.slice(1)||'overview';if(!['overview','plan','projects','github','review','connections'].includes(page))page='overview';document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.dataset.page===page));$('#crumb').textContent=({overview:'OVERVIEW',plan:'STUDY PLAN',projects:'PROJECT LAB',github:'GITHUB ACTIVITY',review:'WEEKLY REFLECTION',connections:'CONNECTIONS'})[page];let html='';if(page==='overview')html=renderOverview({state,gh,commitFeed,selectedDay:selectedWeekDay,name:viewer?.name||'Builder',cityMode:cityView==='city',citySelection,cityAnimate,connections:connections.state,mailNotice:Boolean(latestMail)});
if(page==='connections')html=renderConnections(connections);
if(page==='plan')html=intro('Make space for <em>progress.</em>','Plan your priorities and record the work that moves you forward.','Add priority','task')+timerCard()+stats()+`<section class="card"><div class="card-title"><h2>Coming up</h2><a class="text-button" href="#connections">Connections</a></div>${agendaView(connections.state,state.tasks)}</section>`+`<div class="grid"><div>${taskCard()}<section class="card"><h2>All priorities</h2><p class="hint">Past and upcoming tasks, sorted by date.</p>${tasks([...state.tasks].sort((a,b)=>b.date.localeCompare(a.date)))}</section></div><div>${chart()}<section class="card"><h2>Weekly study goal</h2><p class="hint">Choose a pace that fits school, work, and life.</p><div class="goal-controls"><input type="number" min="1" max="100" id="goal" value="${state.goal}" aria-label="Weekly goal in hours"><span>hours per week</span><button class="text-button" id="save-goal">Save</button></div></section><section class="card"><div class="card-title"><h2>Study log</h2><button class="text-button" data-action="session">Open timer</button></div>${[...state.sessions].reverse().slice(0,20).map(s=>`<div class="task"><div class="task-body"><div class="task-title">${esc(s.topic)}</div><div class="task-meta">${esc(s.date)} · ${formatDuration(sessionSeconds(s))}</div></div><button class="icon-button" data-delete-session="${s.id}" aria-label="Delete study session">×</button></div>`).join('')||'<p class="empty">Start your first timer. Every second counts.</p>'}</section></div></div>`;
if(page==='projects')html=intro('Good ideas. <em>Real things.</em>','Capture the spark, choose the next step, and ship something useful.','New project','project')+`<div class="board">${['Ideas','Building','Shipped'].map(status=>`<section><div class="column-title">${status} · ${state.projects.filter(p=>p.status===status).length}</div>${state.projects.filter(p=>p.status===status).map(p=>`<article class="project-card"><div class="card-title"><h2>${esc(p.title)}</h2><button class="icon-button" data-edit-project="${p.id}" aria-label="Edit ${esc(p.title)}">✎</button></div><p>${esc(p.description)}</p><span class="pill">${esc(p.tags)}</span><p><b>Next step</b><br>${esc(p.next)||'Choose one small next step.'}</p><select aria-label="Status for ${esc(p.title)}" data-status="${p.id}">${['Ideas','Building','Shipped'].map(s=>`<option ${s===p.status?'selected':''}>${s}</option>`).join('')}</select><button class="text-button" data-delete-project="${p.id}">Delete project</button></article>`).join('')||'<div class="empty">Room for what comes next.</div>'}</section>`).join('')}</div>`;
if(page==='github')html=intro('A record of <em>building.</em>','Connect the work you do with the engineer you’re becoming.','Refresh activity','refresh')+`<section class="card"><div class="card-title"><h2>@${esc(state.username)}</h2><button class="text-button" data-action="github">Change username</button></div><p class="sub">Public repositories and recent public GitHub events. No token or paid API needed.</p><p class="hint">${gh.status==='ready'?'Last refreshed '+gh.loaded.toLocaleTimeString():gh.status==='loading'?'Loading public GitHub data…':esc(gh.error||'Unable to load GitHub.')}</p><p class="hint">GitHub’s public events feed is limited to recent activity and may be delayed. This is not your full contribution graph or private commit history.</p></section><div class="grid"><section class="card"><h2>Repositories</h2>${gh.repos.map(r=>`<div class="repo"><div><a href="${esc(r.html_url)}" target="_blank" rel="noopener">${esc(r.name)}</a><p>${esc(r.description||'No description yet.')}</p><small>${esc(r.language||'Project')} · Updated ${new Date(r.pushed_at).toLocaleDateString()}</small></div><small>☆ ${r.stargazers_count}</small></div>`).join('')||'<div class="empty">'+(gh.status==='loading'?'Loading repositories…':'No repositories loaded. Refresh to try again.')+'</div>'}</section><div>${gitCard()}<section class="card"><h2>Recent activity</h2>${gh.events.slice(0,12).map(e=>`<div class="task"><div><div class="task-title">${esc(({PushEvent:'Pushed commits',CreateEvent:'Created a branch or repository',PullRequestEvent:'Pull request activity',IssuesEvent:'Issue activity',WatchEvent:'Starred a repository',ForkEvent:'Forked a repository'})[e.type]||e.type.replace('Event',''))}</div><div class="task-meta">${esc(e.repo.name)} · ${new Date(e.created_at).toLocaleDateString()}</div></div></div>`).join('')||'<p class="empty">No recent public events loaded.</p>'}</section></div></div>`;
if(page==='review'){let w=weekStart(),r=state.reviews[w]||{};html=intro('Pause. Notice. <em>Grow.</em>','Progress is easier to see when you take a moment to look back.','Open study plan','plan')+stats()+`<section class="card wide"><div class="card-title"><h2>Your weekly reflection</h2><span class="pill">Week of ${esc(w)}</span></div><p class="hint">A few honest sentences are enough. Save and come back anytime.</p><form id="review-form">${[['wins','What went well this week?'],['learned','What did you learn or find challenging?'],['next','What is one priority for next week?']].map(([k,label])=>`<label class="field">${label}<textarea name="${k}" placeholder="Write a little about your week…">${esc(r[k]||'')}</textarea></label>`).join('')}<button class="primary">Save reflection</button></form></section><section class="card wide"><h2>Past reflections</h2>${Object.entries(state.reviews).filter(([date])=>date!==w).sort(([a],[b])=>b.localeCompare(a)).map(([date,r])=>`<div class="repo"><div><h3>Week of ${esc(date)}</h3><p>${esc(r.wins)}</p><p>${esc(r.learned)}</p><p>Next: ${esc(r.next)}</p></div></div>`).join('')||'<p class="empty">Your reflections will build a record of how far you’ve come.</p>'}</section>`}$('#app').classList.toggle('city-map-page',page==='overview'&&cityView==='city');$('#app').innerHTML=html;bind()}
function field(name,label,value='',type='text'){return `<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value)}" required ${type==='number'?'min="1" max="1440"':''}></label>`}
function modal(kind,id){if(kind==='session'){if(page!=='plan'){location.hash='plan';return;}document.querySelector('#study-timer')?.scrollIntoView({behavior:'smooth',block:'center'});document.querySelector(timer.running?'#timer-stop':'#timer-topic')?.focus();return;}let p=state.projects.find(p=>p.id===id);$('#modal-title').textContent=({task:'Add a priority',session:'Log study time',project:p?'Edit project':'A new idea',github:'GitHub profile'})[kind];$('#fields').innerHTML=kind==='task'?field('title','What will you work on?')+field('category','Focus area','Java fundamentals')+field('date','Date',day(),'date'):kind==='session'?field('topic','What did you study or build?')+field('minutes','Time spent (minutes)',30,'number')+field('date','Date',day(),'date'):kind==='github'?field('username','Public GitHub username',state.username):field('title','Project name',p?.title)+field('description','What problem does it solve?',p?.description)+field('next','Next small step',p?.next)+field('tags','Technologies or focus',p?.tags)+`<label class="field">Status<select name="status">${['Ideas','Building','Shipped'].map(s=>`<option ${p?.status===s?'selected':''}>${s}</option>`).join('')}</select></label>`;$('#form').onsubmit=e=>{e.preventDefault();let d=Object.fromEntries(new FormData(e.target));for(let k in d)d[k]=d[k].trim();if(Object.values(d).some(v=>!v))return toast('Please fill in each field.');if(kind==='task')state.tasks.push({...d,id:crypto.randomUUID(),done:false});if(kind==='session'){d.minutes=Number(d.minutes);if(d.date>day())return toast('Log completed sessions for today or an earlier date.');state.sessions.push({...d,id:crypto.randomUUID()})}if(kind==='project'){if(p)Object.assign(p,d);else state.projects.push({...d,id:crypto.randomUUID()})}if(kind==='github'){if(!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(d.username))return toast('Enter a valid GitHub username.');state.username=d.username;loadGitHub()}save();$('#modal').close();render();toast('Saved. A little more progress.');};$('#modal').showModal()}
function releaseCity(){cityScrollCleanup?.();cityScrollCleanup=null;cityGeneration++;if(cityScene){cityScene.dispose();cityScene=null;}}
function currentCityModel(){return buildCityModel({state,gh,commitFeed,connections:connections.state,mailNotice:Boolean(latestMail),journey:true});}
function updateCityUI(model=currentCityModel()){
 for(let i=0;i<model.chapters.length;i++){
  const b=model.chapters[i],old=document.querySelector(`[data-card-id="${b.id}"]`);if(!old)continue;
  const template=document.createElement('template');template.innerHTML=renderJourneyCard(model,b,i);const next=template.content.firstElementChild;
  if(old.outerHTML!==next.outerHTML){const open=[...old.querySelectorAll('details[open]')].map(d=>d.dataset.projectId);old.replaceWith(next);next.querySelectorAll('details').forEach(d=>{if(open.includes(d.dataset.projectId))d.open=true;});}
 }
 const hud=$('.journey-hud strong');if(hud)hud.textContent=formatDuration(model.week.seconds);
 cityScene?.setMotion(cityAnimate);bindCityControls();bindConnections();
}
async function loadSelectedReadme(force=false,repository=null){
 const selected=currentCityModel().allProjects.find(p=>repository?p.repo?.full_name===repository:p.id===citySelection);if(!selected?.repo)return;
 const fullName=selected.repo.full_name,username=state.username;gh.readmes??={};
 if(!force&&gh.readmes[fullName]?.status==='loading')return;
 const cached=!force&&readmeLoader.peek(fullName);
 if(cached){if(gh.readmes[fullName]!==cached){gh.readmes[fullName]=cached;render();}return;}
 gh.readmes[fullName]={status:'loading',text:''};render();
 const result=await readmeLoader.load(fullName,{force});if(username!==state.username)return;
 gh.readmes??={};gh.readmes[fullName]=result;if(page==='overview'&&cityView==='city')render();
}

function bindCityControls(){
 const summary=$('#city-summary');if(summary)summary.onclick=()=>{cityView='summary';render();};
 const explore=$('#city-explore');if(explore)explore.onclick=()=>{cityView='city';render();};
 const mail=$('#journey-mail');if(mail)mail.onclick=()=>openMail(latestMail);
 const motion=$('#journey-motion');if(motion){motion.textContent=cityAnimate?'Pause scenery':'Animate scenery';motion.setAttribute('aria-pressed',String(cityAnimate));motion.onclick=()=>{cityAnimate=!cityAnimate;cityScene?.setMotion(cityAnimate);bindCityControls();};}
 document.querySelectorAll('[data-readme-load]').forEach(d=>d.ontoggle=()=>{if(d.open)void loadSelectedReadme(false,d.dataset.readmeLoad);});
 document.querySelectorAll('[data-readme-refresh]').forEach(b=>b.onclick=()=>void loadSelectedReadme(true,b.dataset.readmeRefresh));
}
function bindPageJourney(scene){
 let frame=0,active=-1,overview=true,lastScroll=window.scrollY;
 const root=$('#city-journey'),chapters=[...document.querySelectorAll('[data-chapter-index]')];
 const anchors=()=>chapters.map(c=>{const r=c.getBoundingClientRect();return r.top+window.scrollY+r.height/2;});
 function display(index){active=index;const b=currentCityModel().chapters[index];citySelection=b.id;$('#journey-current').textContent=b.title;chapters.forEach((c,i)=>c.classList.toggle('is-current',i===index));document.querySelectorAll('[data-chapter-jump]').forEach((link,i)=>{if(i===index)link.setAttribute('aria-current','step');else link.removeAttribute('aria-current');});}
 function start(index){overview=false;root.classList.remove('is-overview');const top=anchors()[index]-window.innerHeight/2;window.scrollTo({top,behavior:'instant'});lastScroll=window.scrollY;scene.setProgress(index);display(index);}
 function measure(){frame=0;if(!chapters.length)return;const y=window.scrollY,changed=Math.abs(y-lastScroll)>1;lastScroll=y;
  if(overview){const r=root.getBoundingClientRect();if(changed&&r.top<window.innerHeight/2&&r.bottom>window.innerHeight/2)start(scene.nearestChapter());return;}
  const progress=chapterProgress(anchors(),y+window.innerHeight/2);cityJourneyProgress=progress;scene.setProgress(progress);const index=Math.round(progress);if(index!==active)display(index);
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(measure);}
 function reset(){overview=true;active=-1;lastScroll=window.scrollY;root.classList.add('is-overview');scene.showOverview();$('#journey-current').textContent='Whole city';document.querySelectorAll('[data-chapter-jump]').forEach(link=>link.removeAttribute('aria-current'));}
 const button=$('#journey-overview');if(button)button.onclick=reset;
 document.querySelectorAll('[data-chapter-jump]').forEach(link=>link.onclick=e=>{e.preventDefault();start(Number(link.dataset.chapterJump));});
 reset();window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
 return ()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);if(button)button.onclick=null;};
}
function bindCity(){
 bindCityControls();const canvas=$('#city-canvas');if(!canvas?.isConnected)return;const generation=cityGeneration;
 import('/city.js').then(({mountCity})=>{if(generation!==cityGeneration||!canvas.isConnected)return;const model=currentCityModel();citySignature=citySceneKey(model,document.documentElement?.dataset.theme);cityScene=mountCity({canvas,model,selection:citySelection,animate:cityAnimate});cityScrollCleanup=bindPageJourney(cityScene);}).catch(()=>{if(generation===cityGeneration){const fallback=$('#city-fallback');if(fallback)fallback.hidden=false;canvas.hidden=true;}});
}
function bind(){bindTimer();bindCity();bindConnections();document.querySelectorAll('[data-week-day]').forEach(b=>b.onclick=()=>{selectedWeekDay=b.dataset.weekDay;render();document.querySelector(`[data-week-day="${selectedWeekDay}"]`)?.focus();});document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>b.dataset.action==='refresh'?loadGitHub():b.dataset.action==='plan'?(location.hash='plan'):modal(b.dataset.action));document.querySelectorAll('[data-task]').forEach(c=>c.onchange=()=>{state.tasks.find(t=>t.id===c.dataset.task).done=c.checked;save();render()});for(let kind of ['task','session','project'])document.querySelectorAll(`[data-delete-${kind}]`).forEach(b=>b.onclick=()=>{if(kind==='session'&&timer.owns(b.dataset.deleteSession))return toast('Stop the timer before deleting its session.');let prop=kind==='task'?'tasks':kind==='session'?'sessions':'projects';state[prop]=state[prop].filter(x=>x.id!==b.dataset['delete'+kind[0].toUpperCase()+kind.slice(1)]);save();render();toast('Removed')});document.querySelectorAll('[data-status]').forEach(s=>s.onchange=()=>{state.projects.find(p=>p.id===s.dataset.status).status=s.value;save();toast('Project updated')});document.querySelectorAll('[data-edit-project]').forEach(b=>b.onclick=()=>modal('project',b.dataset.editProject));if($('#save-goal'))$('#save-goal').onclick=()=>{let n=Number($('#goal').value);if(n<1||n>100||!Number.isFinite(n))return toast('Choose a goal between 1 and 100 hours.');state.goal=n;save();render();toast('Goal updated')};if($('#review-form'))$('#review-form').onsubmit=e=>{e.preventDefault();state.reviews[weekStart()]=Object.fromEntries(new FormData(e.target));save();toast('Reflection saved')};}
async function loadWeeklyCommits(username){
 const {start,end}=weekBounds();const until=new Date(Math.min(Date.now(),end.getTime()-1));
 const query=`author:${username} author-date:${start.toISOString()}..${until.toISOString()}`;
 try{
  const response=await fetch(`https://api.github.com/search/commits?q=${encodeURIComponent(query)}&sort=author-date&order=desc&per_page=100`,{headers:{Accept:'application/vnd.github+json'}});
  if(!response.ok)throw Error('Commit search unavailable');const data=await response.json();
  if(!Array.isArray(data.items)||!Number.isFinite(data.total_count))throw Error('Invalid commit search response');
  if(username!==state.username)return;
  commitFeed={items:data.items,total:data.total_count,status:'ready',incomplete:Boolean(data.incomplete_results)};
 }catch{if(username!==state.username)return;commitFeed={items:[],total:null,status:'error',incomplete:false};}
 render();
}
async function loadGitHub(){gh.status='loading';commitFeed={items:[],total:null,status:'loading',incomplete:false};render();const username=state.username;void loadWeeklyCommits(username);try{let responses=await Promise.all([fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=100`),fetch(`https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=100`)]);if(responses.some(r=>!r.ok))throw new Error(responses.some(r=>r.status===403||r.status===429)?'GitHub’s free public API limit was reached. Try again later.':'Could not load that public GitHub profile. Check the username and connection.');let [repos,events]=await Promise.all(responses.map(r=>r.json()));if(username!==state.username)return;gh={repos,events,readmes:gh.readmes||{},status:'ready',loaded:new Date()}}catch(e){gh.status='error';gh.error=e.message}render();void loadSelectedReadme()}
$('#mail-close').onclick=()=>$('#mail-dialog').close();$('#mail-dismiss').onclick=()=>{latestMail=null;$('#mail-dialog').close();render();};
$('#close').onclick=()=>$('#modal').close();window.onhashchange=render;$('#export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.download=`path-backup-${day()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Backup exported')};$('#import').onclick=()=>$('#file').click();$('#file').onchange=async e=>{try{let d=JSON.parse(await e.target.files[0].text());if(!validState(d))throw Error();if(!ready)return toast('Connect to cloud before importing a backup.');if(timer.running)return toast('Stop the timer before importing a backup.');if(!confirm('Replace your synced dashboard progress with this backup on all devices?'))return;state=d;save();render();loadGitHub();toast('Backup restored')}catch{toast('That file is not a valid Path backup.')}e.target.value=''};const profileName=$('#profile-name');if(profileName)profileName.textContent=viewer?.name||'Your workspace';document.querySelectorAll('.avatar').forEach(a=>{a.textContent=(viewer?.name||'Path').split(' ').map(p=>p[0]).slice(0,2).join('').toUpperCase()});render();void boot();void configureConnections();
