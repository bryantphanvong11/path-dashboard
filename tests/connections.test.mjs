import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createConnections,calendarItems,agendaView,emailItem,renderConnections,safeGoogleLink} from '../public/connections.mjs';
import {resolvedAppearance} from '../public/appearance.mjs';
const clientId='123-test.apps.googleusercontent.com';
function setup(fetcher){let config,clock=100000;const notices=[];const api=createConnections({fetcher,now:()=>clock,onMail:m=>notices.push(m),oauth:()=>({initTokenClient(c){config=c;return {requestAccessToken(){}}},hasGrantedAllScopes:r=>!r.denied})});api.configure(clientId);return {api,notices,grant(service='gmail',extra={}){api.connect(service);config.callback({access_token:'temporary-token',expires_in:3600,...extra});},advance(ms){clock+=ms}}}
const settle=async()=>{for(let i=0;i<10;i++)await new Promise(r=>setImmediate(r));};
test('calendar normalizes all-day dates, drops cancelled/past events and rejects offsite links',()=>{
 const items=calendarItems([{id:'all',summary:'All day',start:{date:'2026-11-29'},end:{date:'2026-11-30'},htmlLink:'https://calendar.google.com/calendar/event?eid=1'},{id:'cancel',status:'cancelled',start:{date:'2026-11-29'}},{id:'old',start:{date:'2020-01-01'}},{id:'unsafe',summary:'<img src=x onerror=bad()>',start:{dateTime:'2026-11-29T16:00:00Z'},htmlLink:'javascript:bad()'}],new Date('2026-11-29T12:00:00Z'));
 assert.equal(items.length,2);assert.equal(items[0].allDay,true);assert.equal(items[0].date,'2026-11-29');assert.equal(items[1].url,null);
 const view=agendaView({calendar:{status:'ready',items}},[],new Date('2026-11-29T12:00:00Z'));assert.ok(view.includes('&lt;img'));assert.ok(!view.includes('javascript:'));
 assert.equal(safeGoogleLink('https://calendar.google.com.evil.test/x','calendar'),null);
});
test('read-only Gmail polls bounded metadata, deduplicates notices and never modifies messages',async()=>{
 const requests=[];const x=setup(async(url,options)=>{requests.push({url,options});if(url.includes('?labelIds='))return Response.json({messages:[{id:'a'}]});return Response.json({id:'a',snippet:'Preview text',payload:{headers:[{name:'Subject',value:'An update'},{name:'From',value:'Sender'},{name:'Message-ID',value:'<a@test>'}]}})});
 x.grant();await settle();assert.equal(x.api.state.gmail.status,'ready');assert.equal(x.notices.length,1);await x.api.refresh('gmail');assert.equal(x.notices.length,1);
 assert.ok(requests.every(r=>!r.options.method));assert.ok(requests.every(r=>r.options.headers.Authorization==='Bearer temporary-token'));assert.ok(requests[0].url.includes('maxResults=5'));assert.ok(requests[1].url.includes('format=metadata'));
 x.api.disconnect('gmail');assert.equal(x.api.hasSession('gmail'),false);assert.equal(x.api.state.gmail.items.length,0);
 assert.ok(!JSON.stringify(x.api.state).includes('temporary-token'));
});
test('disconnect invalidates in-flight requests and prevents stale mail from returning',async()=>{
 let release;const x=setup(()=>new Promise(resolve=>{release=resolve}));x.grant();x.api.disconnect('gmail');release(Response.json({messages:[]}));await settle();assert.equal(x.api.state.gmail.status,'disconnected');assert.equal(x.notices.length,0);
});
test('denied grants, expired sessions and API limits leave the dashboard usable',async()=>{
 const denied=setup(async()=>Response.json({}));denied.grant('gmail',{denied:true});assert.equal(denied.api.hasSession('gmail'),false);assert.ok(denied.api.state.gmail.error);
 const x=setup(async()=>new Response('{}',{status:429}));x.grant();await settle();assert.equal(x.api.state.gmail.status,'error');assert.match(x.api.state.gmail.error,/limiting/);x.advance(3600000);await x.api.refresh('gmail');assert.equal(x.api.hasSession('gmail'),false);assert.equal(x.api.state.gmail.items.length,0);
});
test('calendar requests expand recurring primary-calendar events and label truncation',async()=>{
 const x=setup(async(url)=>{const u=new URL(url);assert.ok(u.pathname.includes('/primary/events'));assert.equal(u.searchParams.get('singleEvents'),'true');assert.equal(u.searchParams.get('orderBy'),'startTime');assert.equal(u.searchParams.get('maxResults'),'50');return Response.json({items:[],nextPageToken:'more'});});x.grant('calendar');await settle();assert.equal(x.api.state.calendar.status,'ready');assert.equal(x.api.state.calendar.partial,true);
});
test('mail and connection rendering escape untrusted headers and keep Google optional',()=>{
 const m=emailItem({id:'m',payload:{headers:[{name:'Subject',value:'<script>bad</script>'},{name:'From',value:'<img src=x>'}]}});assert.match(m.url,/^https:\/\/mail.google.com\//);
 const x=setup(async()=>Response.json({}));x.api.state.gmail.items=[m];const html=renderConnections(x.api);assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<img src=x>'));assert.ok(html.includes('GOOGLE_CLIENT_ID'));assert.equal(x.api.configure('client-secret'),false);
 assert.equal(resolvedAppearance('system',true),'dark');assert.equal(resolvedAppearance('light',true),'light');assert.equal(resolvedAppearance('system',false),'light');
});

test('public client setup validates IDs and changing it clears Google sessions without dropping Apple imports',async()=>{
 const {validGoogleClientId}=await import('../public/connections.mjs');
 assert.equal(validGoogleClientId(' '+clientId+' '),true);assert.equal(validGoogleClientId('secret-value'),false);
 const x=setup(async()=>Response.json({messages:[]}));x.grant();await settle();
 const item={id:'apple-1',title:'Class',start:'2026-12-05T12:00:00Z',end:'2026-12-05T13:00:00Z',source:'Apple Calendar'};
 x.api.importApple({items:[item],partial:false,skipped:0},'Private.ics');
 x.api.configure('456-another.apps.googleusercontent.com');assert.equal(x.api.hasSession('gmail'),false);assert.equal(x.api.state.gmail.items.length,0);assert.equal(x.api.state.apple.items.length,1);
 x.api.clear();assert.equal(x.api.state.apple.items.length,0);assert.equal(x.api.state.apple.status,'disconnected');
});
test('Apple and Google events share the agenda in date order and imported filenames stay escaped',async()=>{
 const {combinedCalendar}=await import('../public/connections.mjs');const x=setup(async()=>Response.json({}));
 x.api.state.calendar={status:'ready',items:[{id:'g',title:'Google event',start:'2026-12-06T18:00:00Z'}]};
 x.api.importApple({items:[{id:'a',title:'<script>Apple event</script>',start:'2026-12-05T18:00:00Z',source:'Apple Calendar'}],partial:false},'<img src=x>.ics');
 const merged=combinedCalendar(x.api.state,new Date('2026-12-04T00:00:00Z'));assert.deepEqual(merged.items.map(e=>e.id),['a','g']);
 const agenda=agendaView(x.api.state,[],new Date('2026-12-04T00:00:00Z'));assert.ok(agenda.includes('Apple Calendar'));assert.ok(agenda.includes('Google Calendar'));assert.ok(agenda.includes('&lt;script&gt;'));
 const html=renderConnections(x.api);assert.ok(html.includes('&lt;img src=x&gt;.ics'));assert.ok(!html.includes('<img src=x>'));assert.ok(html.includes('Snapshot only'));assert.ok(html.includes('http://localhost:8787'));
 x.api.removeApple();assert.equal(x.api.state.apple.items.length,0);assert.equal(x.api.state.calendar.items.length,1);
});
