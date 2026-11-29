const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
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
 const state={calendar:fresh(),gmail:fresh()},tokens={},epochs={calendar:0,gmail:0},inflight={},seen=new Set();
 let clientId='',library=null;
 const update=()=>onChange(state);
 function configure(id){clientId=/^[\w.-]+\.apps\.googleusercontent\.com$/.test(id||'')?id:'';return Boolean(clientId);}
 function forget(service){epochs[service]++;delete tokens[service];delete inflight[service];state[service]=fresh();if(service==='gmail')seen.clear();update();}
 function clear(){forget('calendar');forget('gmail');}
 function ensureLibrary(){
  if(oauth())return Promise.resolve();if(library)return library;
  library=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;const timeout=setTimeout(()=>{script.remove();library=null;reject(Error('Google sign-in could not load. Try again.'));},12000);script.onload=()=>{clearTimeout(timeout);resolve()};script.onerror=()=>{clearTimeout(timeout);script.remove();library=null;reject(Error('Google sign-in could not load. Try again.'))};document.head.append(script);});return library;
 }
 async function request(service,path,epoch){
  const token=tokens[service];if(!token||token.expires<=now()){forget(service);throw Error('Your Google session expired. Connect again.');}
  const response=await fetcher(path,{headers:{Authorization:'Bearer '+token.value},signal:AbortSignal.timeout(12000),cache:'no-store'});
  if(epoch!==epochs[service])throw Error('Connection changed.');
  if(!response.ok){if(response.status===401)forget(service);throw Error(response.status===429?'Google is temporarily limiting requests. Try again shortly.':response.status===403?'Google did not grant access. Check the enabled API and consent permissions.':'Google could not load this data. Connect again or retry.');}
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
 return {state,configure,prepare,connect,refresh,disconnect:forget,clear,get configured(){return Boolean(clientId)},get prepared(){return Boolean(oauth())},hasSession:service=>Boolean(tokens[service]&&tokens[service].expires>now())};
}
export function agendaView(state,tasks=[],now=new Date()){
 const pending=tasks.filter(t=>!t.done&&t.date>=localDate(now)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
 const service=state?.calendar||fresh();
 return `<div class="agenda-list">${service.items.slice(0,5).map(e=>`<article><span class="agenda-icon" aria-hidden="true">▦</span><div><h3>${e.url?`<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.title)}</a>`:esc(e.title)}</h3><p>${esc(new Date(e.start).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}))} · ${e.allDay?'All day':esc(new Date(e.start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}))} · Google Calendar</p></div></article>`).join('')}${pending.map(t=>`<article><span class="agenda-icon" aria-hidden="true">◷</span><div><h3>${esc(t.title)}</h3><p>${esc(t.date)} · Saved priority</p></div></article>`).join('')||(!service.items.length?'<p class="empty">Your upcoming work will appear here.</p>':'')}
 ${service.status!=='ready'?`<p class="hint">${service.status==='loading'?'Loading your calendar…':esc(service.error||'Connect Google Calendar to add upcoming events.')} <a class="text-button" href="#connections">Connections</a></p>`:''}${service.partial?'<p class="hint">Showing the first 50 calendar events in the next 30 days.</p>':''}</div>`;
}
const localDate=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export function renderConnections(connection){
 return `<div class="intro"><div><div class="eyebrow">YOUR WORKSPACE, CONNECTED</div><h1>A little more <em>in sync.</em></h1><p class="sub">Bring upcoming work and quiet mail updates into your world.</p></div></div><div class="connection-grid">${[['calendar','Google Calendar','Upcoming projects, assignments, and events from your primary calendar.'],['gmail','Gmail messenger','A person in your city carries the latest unread inbox preview. Select the messenger to read it.']].map(([key,title,description])=>{const s=connection.state[key];return `<section class="card"><div class="connection-icon" aria-hidden="true">${key==='calendar'?'▦':'✉'}</div><h2>${title}</h2><p class="sub">${description}</p><span class="pill">${({ready:'Connected for this visit',loading:'Loading…',authorizing:'Waiting for Google…',error:'Could not refresh',disconnected:'Not connected'})[s.status]}</span>${s.updated?`<p class="hint">Updated ${esc(new Date(s.updated).toLocaleTimeString())}</p>`:''}${s.error?`<p class="connection-error" role="status">${esc(s.error)}</p>`:''}<div class="connection-actions"><button class="primary" data-connect="${key}" ${['loading','authorizing'].includes(s.status)?'disabled':''}>${connection.hasSession(key)?'Reconnect':connection.prepared?'Connect':'Prepare connection'}</button>${connection.hasSession(key)?`<button class="secondary" data-refresh-service="${key}">Refresh</button><button class="text-button" data-disconnect="${key}">Disconnect</button>`:''}</div><p class="hint">Read-only · Clears when you reload or sign out</p></section>`}).join('')}</div><section class="card"><h2>Upcoming work</h2>${agendaView(connection.state)}</section><section class="card"><h2>Mail previews</h2><p class="hint">No emails are marked read or changed. Previews are shown only after you open them.</p>${connection.state.gmail.items.map(m=>`<button class="mail-row" data-open-mail="${esc(m.id)}"><span aria-hidden="true">✉</span><span><b>${esc(m.title)}</b><small>${esc(m.from)}</small></span><span>Open</span></button>`).join('')||'<p class="empty">Connect Gmail to load up to five unread messages.</p>'}</section><details class="card connection-setup" ${connection.configured?'':'open'}><summary>${connection.configured?'About your connections':'Set up Google connections'}</summary><p>This dashboard needs its own Google OAuth client ID. Your ChatGPT connections do not automatically connect this website.</p><ol><li>In Google Cloud Console, enable the Google Calendar API and Gmail API.</li><li>Configure the OAuth consent screen and add your account as a test user while the app is in testing.</li><li>Create a Web application OAuth client. Add this website’s origin to Authorized JavaScript origins.</li><li>Set <code>GOOGLE_CLIENT_ID</code> in the Worker configuration to the public client ID, then deploy. No client secret is used.</li></ol><p>Only the requested service gets read access. Tokens and previews stay in this tab’s memory. Google consent and test-user restrictions apply. Disconnect clears the local session; manage account-wide access in <a href="https://myaccount.google.com/connections" target="_blank" rel="noopener">your Google account</a>.</p><p>Calendar refreshes every five minutes and Gmail every two minutes while the page is visible. These are periodic checks, not push notifications; nothing polls while this tab is hidden.</p></details>`;
}
