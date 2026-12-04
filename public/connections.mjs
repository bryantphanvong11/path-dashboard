const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const validGoogleClientId=id=>typeof id==='string'&&/^[\w.-]+\.apps\.googleusercontent\.com$/.test(id.trim());
const scopes={calendar:'https://www.googleapis.com/auth/calendar.events.readonly',gmail:'https://www.googleapis.com/auth/gmail.readonly'};
const fresh=()=>({status:'disconnected',items:[],updated:null,error:'',partial:false});
export function safeGoogleLink(value,service){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname===(service==='calendar'?'calendar.google.com':'mail.google.com')?u.href:null;}catch{return null;}}
export function calendarItems(items,now=new Date()){
 return items.filter(e=>e.status!=='cancelled'&&e.start&&(e.start.dateTime||e.start.date)).map(e=>({id:String(e.id),title:String(e.summary||'Untitled event').slice(0,500),date:e.start.date||null,start:e.start.dateTime||e.start.date+'T00:00:00',end:e.end?.dateTime||(e.end?.date?e.end.date+'T00:00:00':null),allDay:Boolean(e.start.date),url:safeGoogleLink(e.htmlLink,'calendar')}))
 .filter(e=>Number.isFinite(new Date(e.start).getTime())&&new Date(e.end||e.start)>=now).sort((a,b)=>new Date(a.start)-new Date(b.start)).slice(0,50);
}
export function emailItem(item){const headers=item.payload?.headers||[],header=name=>String(headers.find(h=>h.name.toLowerCase()===name.toLowerCase())?.value||'');return {id:String(item.id),title:(header('Subject')||'(No subject)').slice(0,500),from:header('From').slice(0,300),snippet:String(item.snippet||'').slice(0,500),url:header('Message-ID')?'https://mail.google.com/mail/u/0/#search/'+encodeURIComponent('rfc822msgid:'+header('Message-ID')):'https://mail.google.com/mail/u/0/#inbox/'+encodeURIComponent(item.id),received:Number(item.internalDate)||0};}
// OAuth tokens and private service data stay in memory and are cleared on reload/sign-out.
export function createConnections({fetcher=fetch,now=()=>Date.now(),onChange=()=>{},onMail=()=>{},oauth=()=>globalThis.google?.accounts?.oauth2}={}){
 const state={calendar:fresh(),gmail:fresh(),apple:fresh()},tokens={},epochs={calendar:0,gmail:0},inflight={},seen=new Set();
 let clientId='',library=null;
 const update=()=>onChange(state);
 function configure(id){const next=validGoogleClientId(id)?id.trim():'';if(next!==clientId){forget('calendar');forget('gmail');clientId=next;}return Boolean(clientId);}
 function forget(service){epochs[service]++;delete tokens[service];delete inflight[service];state[service]=fresh();if(service==='gmail')seen.clear();update();}
 function clear(){forget('calendar');forget('gmail');state.apple=fresh();update();}
 function importApple(result,label='Imported calendar'){state.apple={status:'ready',items:result.items,updated:now(),error:'',partial:result.partial,skipped:result.skipped,label:String(label).slice(0,150)};update();}
 function removeApple(){state.apple=fresh();update();}
 function ensureLibrary(){
  if(oauth())return Promise.resolve();if(library)return library;
  library=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;const timeout=setTimeout(()=>{script.remove();library=null;reject(Error('Google sign-in could not load. Try again.'));},12000);script.onload=()=>{clearTimeout(timeout);if(oauth())resolve();else{script.remove();library=null;reject(Error('Google sign-in is unavailable. Check content blockers and retry.'));}};script.onerror=()=>{clearTimeout(timeout);script.remove();library=null;reject(Error('Google sign-in could not load. Try again.'))};document.head.append(script);});return library;
 }
 async function request(service,path,epoch){
  const token=tokens[service];if(!token||token.expires<=now()){forget(service);throw Error('Your Google session expired. Connect again.');}
  const response=await fetcher(path,{headers:{Authorization:'Bearer '+token.value},signal:AbortSignal.timeout(12000),cache:'no-store'});
  if(epoch!==epochs[service])throw Error('Connection changed.');
  if(!response.ok){if(response.status===401)forget(service);throw Error(response.status===429?'Google is temporarily limiting requests. Try again shortly.':response.status===403?'Google refused this request. Enable the service API and check consent scopes, test users, or your school’s account restrictions.':'Google could not load this data. Connect again or retry.');}
  return response.json();
 }
 function refresh(service){
  if(!scopes[service])return Promise.reject(Error('Unknown service.'));if(inflight[service])return inflight[service];
  const epoch=epochs[service];state[service].status='loading';update();
  const work=(async()=>{try{
   if(service==='calendar'){
    const start=new Date(now()),end=new Date(start);end.setDate(end.getDate()+30);
    const params=new URLSearchParams({timeMin:start.toISOString(),timeMax:end.toISOString(),singleEvents:'true',orderBy:'startTime',maxResults:'50'});
    const data=await request(service,'https://www.googleapis.com/calendar/v3/calendars/primary/events?'+params,epoch);
    if(epoch!==epochs[service])return;
    state.calendar={status:'ready',items:calendarItems(data.items||[],start),updated:now(),error:'',partial:Boolean(data.nextPageToken)};
   }else{
    const data=await request(service,'https://gmail.googleapis.com/gmail/v1/users/me/messages?labelIds=INBOX&labelIds=UNREAD&maxResults=5',epoch);
    const messages=await Promise.all((data.messages||[]).slice(0,5).map(m=>request(service,'https://gmail.googleapis.com/gmail/v1/users/me/messages/'+encodeURIComponent(m.id)+'?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Message-ID',epoch)));
    if(epoch!==epochs[service])return;
    const items=messages.map(emailItem);const incoming=items.filter(m=>!seen.has(m.id));
    for(const m of items)seen.add(m.id);if(seen.size>500){seen.clear();items.forEach(m=>seen.add(m.id));}
    state.gmail={status:'ready',items,updated:now(),error:'',partial:Boolean(data.nextPageToken)};
    if(incoming.length)onMail(incoming[0]);
   }
   update();
  }catch(e){if(epoch===epochs[service]){state[service]={...state[service],status:tokens[service]?'error':'disconnected',error:e.message};update();}}
  finally{if(epoch===epochs[service])delete inflight[service];}})();
  inflight[service]=work;return work;
 }
 // Call prepare before a second click so popup authorization keeps a direct user gesture.
 async function prepare(){if(!clientId)throw Error('Google connection setup is needed. See the setup instructions below.');await ensureLibrary();}
 function connect(service){
  if(!scopes[service]||!clientId||!oauth())throw Error('Prepare the Google connection first.');
  const epoch=++epochs[service];delete tokens[service];delete inflight[service];state[service]={...fresh(),status:'authorizing'};update();
  const client=oauth().initTokenClient({client_id:clientId,scope:scopes[service],include_granted_scopes:false,
   callback(response){if(epoch!==epochs[service])return;
    if(response.error||!response.access_token||!Number.isFinite(Number(response.expires_in))||Number(response.expires_in)<=60||!oauth().hasGrantedAllScopes(response,scopes[service])){state[service]={...fresh(),error:'Permission was not granted. Your dashboard still works.'};update();return;}
    tokens[service]={value:response.access_token,expires:now()+Math.max(0,Number(response.expires_in)-60)*1000};void refresh(service);
   },error_callback(){if(epoch===epochs[service]){state[service]={...fresh(),error:'The connection window was closed or blocked. Try again.'};update();}}});
  client.requestAccessToken({prompt:'consent'});
 }
 return {state,configure,prepare,connect,refresh,disconnect:forget,clear,importApple,removeApple,get clientId(){return clientId},get configured(){return Boolean(clientId)},get prepared(){return Boolean(clientId&&oauth())},hasSession:service=>Boolean(tokens[service]&&tokens[service].expires>now())};
}
export function agendaView(state,tasks=[],now=new Date()){
 const pending=tasks.filter(t=>!t.done&&t.date>=localDate(now)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
 const service=combinedCalendar(state,now);
 return `<div class="agenda-list">${service.items.slice(0,5).map(e=>`<article><span class="agenda-icon" aria-hidden="true">▦</span><div><h3>${e.url?`<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.title)}</a>`:esc(e.title)}</h3><p>${esc(new Date(e.start).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}))} · ${e.allDay?'All day':esc(new Date(e.start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}))} · ${esc(e.source||'Google Calendar')}</p></div></article>`).join('')}${pending.map(t=>`<article><span class="agenda-icon" aria-hidden="true">◷</span><div><h3>${esc(t.title)}</h3><p>${esc(t.date)} · Saved priority</p></div></article>`).join('')||(!service.items.length?'<p class="empty">Your upcoming work will appear here.</p>':'')}
 ${service.status!=='ready'?`<p class="hint">${service.status==='loading'?'Loading your calendar…':esc(service.error||'Connect Google Calendar or import an Apple calendar to add upcoming events.')} <a class="text-button" href="#connections">Connections</a></p>`:''}${service.partial?'<p class="hint">Some events were omitted or could not be read. Google loads up to 50 events; Apple imports up to 200 occurrences for the next 30 days.</p>':''}</div>`;
}
const localDate=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export function combinedCalendar(state,now=new Date()){
 const google=state?.calendar||fresh(),apple=state?.apple||fresh();
 return {...google,status:google.status==='ready'||apple.status==='ready'?'ready':google.status,partial:Boolean(google.partial||apple.partial),items:[...google.items.map(e=>({...e,source:'Google Calendar'})),...apple.items].filter(e=>new Date(e.end||e.start)>now||new Date(e.start)>=now).sort((a,b)=>new Date(a.start)-new Date(b.start))};
}
export function renderConnections(connection){
 const apple=connection.state.apple||fresh(),origin=globalThis.location?.origin||'http://localhost:8787';
 return `<div class="intro"><div><div class="eyebrow">YOUR WORKSPACE, CONNECTED</div><h1>A little more <em>in sync.</em></h1><p class="sub">Your calendars and mail, with you in control.</p></div></div>
 <div class="connection-grid">${[['calendar','Google Calendar','Upcoming events from your primary Google calendar, refreshed while Path is open.'],['gmail','Gmail','Up to five unread inbox previews. Opening a preview never marks the email read.']].map(([key,title,description])=>{
 const s=connection.state[key];return `<section class="card"><h2>${title}</h2><p class="sub">${description}</p><span class="pill">${({ready:'Connected for this visit',loading:'Loading…',authorizing:'Waiting for Google…',error:'Could not refresh',disconnected:'Not connected'})[s.status]}</span>${s.updated?`<p class="hint">Updated ${esc(new Date(s.updated).toLocaleTimeString())}</p>`:''}${s.error?`<p class="connection-error" role="status">${esc(s.error)}</p>`:''}<div class="connection-actions"><button class="primary" data-connect="${key}" ${!connection.configured||['loading','authorizing'].includes(s.status)?'disabled':''}>${connection.hasSession(key)?'Reconnect':connection.prepared?'Connect '+title:'Load Google sign-in'}</button>${connection.hasSession(key)?`<button class="secondary" data-refresh-service="${key}">Refresh</button><button class="text-button" data-disconnect="${key}">Disconnect</button>`:''}</div>${!connection.configured?'<p class="hint">Complete Google setup below to enable Connect.</p>':''}<p class="hint">Read-only · Connect again after reload or session expiry</p></section>`;}).join('')}
 <section class="card"><h2>Apple Calendar</h2><p class="sub">Import a private calendar export from your Mac. No Apple password, public link, or upload needed.</p><span class="pill">${apple.status==='ready'?'Imported for this visit':'No calendar imported'}</span>${apple.updated?`<p class="hint">${esc(apple.label)} · Imported ${esc(new Date(apple.updated).toLocaleTimeString())} · ${apple.items.length} upcoming events</p>`:''}<div class="connection-actions"><label class="secondary" for="apple-calendar-file">${apple.status==='ready'?'Replace .ics file':'Import .ics file'}</label><input id="apple-calendar-file" type="file" accept=".ics,text/calendar" aria-label="Import Apple Calendar .ics file">${apple.status==='ready'?'<button id="apple-calendar-remove" class="text-button">Remove import</button>':''}</div><p id="apple-import-status" class="hint" role="status"></p><p class="hint">Mac Calendar → select a calendar → File → Export → Export. Choose .ics, not Calendar Archive (.icbu).</p><p class="hint">Snapshot only; re-import for updates. Events clear on reload or sign-out. Shows the next 30 days; floating dates use this device’s timezone.</p>${apple.partial?`<p class="connection-error" role="status">Some events could not be included (${apple.skipped||0} skipped records). Large or complex recurrence series are limited; named timezones need their VTIMEZONE definition in the export.</p>`:''}</section></div>
 <section class="card"><h2>Upcoming work</h2>${agendaView(connection.state)}</section>
 <section class="card"><h2>Mail previews</h2><p class="hint">Only messages you choose to open reveal their preview text. Path never sends, archives, deletes, or marks mail read.</p>${connection.state.gmail.items.map(m=>`<button class="mail-row" data-open-mail="${esc(m.id)}"><span aria-hidden="true">✉</span><span><b>${esc(m.title)}</b><small>${esc(m.from)}</small></span><span>Open</span></button>`).join('')||'<p class="empty">Connect Gmail to load unread inbox messages.</p>'}</section>
 <details class="card connection-setup" ${connection.configured?'':'open'}><summary>${connection.configured?'Google setup and connection help':'Set up Google Calendar and Gmail'}</summary>
 <p>Path needs a Google OAuth Web client. ChatGPT’s connections and your GitHub login do not connect this website.</p>
 <ol><li>Open <a href="https://console.cloud.google.com/apis/library" target="_blank" rel="noopener">Google Cloud Console</a>, create/select a project, and enable Google Calendar API and Gmail API.</li><li>In Google Auth Platform, complete Branding and choose an External audience. Keep the app in Testing and add your Google account under Test users. School or work administrators may restrict access.</li><li>In Data Access, add <code>https://www.googleapis.com/auth/calendar.events.readonly</code> and <code>https://www.googleapis.com/auth/gmail.readonly</code>. Gmail access is restricted by Google; broader public use needs Google's verification.</li><li>Create a Web application client under Clients. Add these Authorized JavaScript origins separately, without a trailing slash: <code>https://path-dashboard.bryantphanvong.workers.dev</code>, <code>http://localhost</code>, and <code>http://localhost:8787</code>. This visit uses <code>${esc(origin)}</code>. Add a different port if your preview uses one. The popup token flow has no redirect callback to configure.</li><li>Copy the public client ID ending in <code>.apps.googleusercontent.com</code> into the field below. Never paste a client secret.</li></ol>
 <form id="google-client-form"><label class="field" for="google-client-id">Public Google client ID<input id="google-client-id" name="clientId" value="${esc(connection.clientId||'')}" autocomplete="off" spellcheck="false" placeholder="123-example.apps.googleusercontent.com" required></label><button class="primary" type="submit">Save setup on this device</button> <button class="text-button" type="button" id="google-client-reset">Use website default</button></form>
 <p class="hint">Only this public app identifier is saved on this device. To enable Google for all visitors, the owner sets <code>GOOGLE_CLIENT_ID</code> in the existing Worker's configuration and deploys. Each visitor grants their own access.</p>
 <p>Connect each service separately and select the account you want in Google's popup. If the library needs loading, select Connect again after it loads. If Google reports <code>origin_mismatch</code>, check the exact scheme, host, and port above. For <code>access_denied</code> or a blocked app, check test users, scopes, APIs and account restrictions.</p>
 <p>Tokens, imported events and previews stay in this tab's memory and clear on reload or sign-out. Disconnect clears Path's session; remove account-wide access in <a href="https://myaccount.google.com/connections" target="_blank" rel="noopener">your Google account</a>. Calendar checks every five minutes and Gmail every two minutes while visible. There are no background notifications when Path is closed.</p><p><a href="/privacy.html" target="_blank" rel="noopener">Connection privacy details</a></p></details>`;
}
