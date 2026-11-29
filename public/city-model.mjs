import {projectInspector} from './project-inspector.mjs';
import {cityProjects} from './github-projects.mjs';
import {summarizeWeek,localDay,dailyPrompt} from './weekly-overview.mjs';
import {formatDuration} from './study-timer.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function buildCityModel({state,gh,commitFeed,now=new Date(),projectPage=0}) {
  const week=summarizeWeek(state,gh.status==='ready'?gh.events:[],commitFeed.status==='ready'?commitFeed.items:[],now);
  const date=localDay(week.start);
  const seed=[...date].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,7);
  const buildings=week.days.map((d,i)=>({id:`day-${d.key}`,kind:'day',label:d.date.toLocaleDateString(undefined,{weekday:'short'}),title:d.date.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}),x:(i-3)*5,z:12,width:3.2,depth:3.2,height:1+Math.min(10,d.seconds/1800+d.tasks.filter(t=>t.done).length*.4),color:d.today?'#a994ff':'#70d6d0',active:d.seconds>0||d.tasks.some(t=>t.done),
    value:formatDuration(d.seconds),description:d.future?'A new block waiting for your next session.':d.seconds?'This building grows with recorded study time and completed priorities.':'A foundation is ready. Your first study session will begin building it.',
    lines:[...d.tasks.map(t=>`${t.done?'Done':'Planned'} · ${t.title}`),...d.sessions.map(s=>`${s.topic} · ${formatDuration(s.seconds??Math.round(s.minutes*60))}`)],href:'#plan',action:'Open study plan'}));
  buildings.push({id:'study',kind:'study',label:'STUDY DISTRICT',title:'Learning tower',x:-11,z:-2,width:5,depth:5,height:3+Math.min(14,week.seconds/3600*1.4),color:'#a994ff',active:week.seconds>0,value:formatDuration(week.seconds),description:`${Math.round(week.seconds/(state.goal*3600)*100)}% of your ${state.goal}-hour weekly goal. Height grows with study hours; the foundation is always here.`,lines:week.topics.map(([topic,s])=>`${topic} · ${formatDuration(s)}`),href:'#plan',action:'Continue studying'});
  const commitsKnown=commitFeed.status==='ready';
  buildings.push({id:'github',kind:'github',label:'GITHUB EXCHANGE',title:'GitHub exchange',x:11,z:-2,width:5,depth:5,height:3+Math.min(12,week.events.length*.45+(commitsKnown?Math.min(25,commitFeed.total)*.25:0)),color:'#70d6d0',active:week.events.length>0||commitsKnown&&commitFeed.total>0,value:commitsKnown?`${commitFeed.total} public commits`:'Commit data unavailable',description:`${gh.status==='ready'?week.events.length+' public events loaded.':'Public events '+(gh.status==='loading'?'are loading.':'are unavailable.')} Only this week's available public data powers this tower; private work is not included.`,lines:week.commits.slice(0,5).map(c=>c.commit.message.split('\n')[0]),href:'#github',action:'See GitHub activity'});
  const allProjects=cityProjects(state.projects,gh.repos||[],gh.readmes||{},now);
  const page=Math.max(0,Math.min(Math.floor(projectPage),Math.max(0,Math.ceil(allProjects.length/6)-1)));
  const projects=allProjects.slice(page*6,page*6+6);
  const palette=['#8bd8df','#b49aff','#e7b677','#e991b8','#8ad3ad','#8caaf0'];
  projects.forEach((p,i)=>{
    const hash=[...(p.repo?.full_name||p.id)].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,17);
    const color=palette[hash%palette.length],status=p.status;
    const info=p.info;
    buildings.push({id:p.id,kind:'project',island:true,project:p,label:p.title,title:p.title,
      x:i<3?-40:40,z:(i%3-1)*23,width:4.5,depth:4.5,height:({Ideas:2.2,Building:7,Shipped:11,Archived:4,Unknown:4})[status]||4,
      color,beaconColor:({Ideas:'#b49aff',Building:'#efc77b',Shipped:'#70e3c8',Archived:'#8d98ad',Unknown:'#8caaf0'})[status]||'#8caaf0',
      active:!['Ideas','Archived'].includes(status),value:p.statusLabel,stage:status,description:p.description||'A project in your city.',
      lines:[p.statusSource,...(info?.features||[]),p.next?`Your next step · ${p.next}`:''].filter(Boolean),
      href:info?.url||'#projects',action:info?'View repository':'Open project lab'});
  });
  buildings.push({id:'reflection',kind:'reflection',label:'REFLECTION GARDEN',title:'Reflection garden',x:0,z:-1,width:4,depth:4,height:1.5,color:'#efc77b',active:Boolean(state.reviews[date]),value:state.reviews[date]?'Reflection saved':'Room to reflect',description:dailyPrompt(now),lines:state.reviews[date]?[state.reviews[date].wins,state.reviews[date].learned,state.reviews[date].next].filter(Boolean):['Pause for a moment. What did this week teach you?'],href:'#review',action:'Visit your weekly reflection'});
  return {week,date,seed,buildings,goal:state.goal,quote:dailyPrompt(now),projectsShown:projects.length,projectsTotal:allProjects.length,allProjects,projectPage:page,projectPages:Math.max(1,Math.ceil(allProjects.length/6))};
}

export function renderCityOverview(model,selection='study',animate=false,detailsOpen=true) {
  const selected=model.buildings.find(b=>b.id===selection)||model.buildings.find(b=>b.id==='study');
  const weekEnd=model.week.days[6].date;
  const dates=`${model.week.start.toLocaleDateString(undefined,{month:'short',day:'numeric'})} – ${weekEnd.toLocaleDateString(undefined,{month:'short',day:'numeric'})}`;
  return `<section class="progress-city"><div class="city-heading"><div><div class="eyebrow">YOUR WEEKLY WORLD · ${esc(dates)}</div><h1>Your world, <em>taking shape.</em></h1><p class="sub">One city for your week. An island for every project. Explore what you're building.</p></div><button class="secondary" id="city-summary">Summary view</button></div>
  <div class="city-layout"><section class="city-viewport" aria-label="Interactive 3D progress archipelago"><div class="city-hud"><div><span>WEEKLY STUDY</span><strong>${formatDuration(model.week.seconds)}</strong><small>of ${model.goal} hours · ${model.week.studyDays} study days</small></div><div class="city-world-badge">WEEK ${esc(model.date)}<span>Project archipelago</span></div></div>
  <canvas id="city-canvas" tabindex="0" aria-label="3D city and project islands. Drag to orbit, scroll to zoom. Use district buttons or the project selector to explore with a keyboard."></canvas><div id="city-fallback" class="city-fallback" hidden><h2>The 3D map could not load</h2><p>You can still explore the project information with the controls below, or open Summary view.</p></div>
  <section class="city-inspector ${detailsOpen?'':'is-collapsed'}" aria-label="Selected city district"><div class="city-inspector-top"><span class="city-kicker">${selected.island?'PROJECT ISLAND':'EXPLORE YOUR CITY'}</span><button id="city-close-details" class="icon-button" aria-label="Hide map details">×</button></div><div class="island-title-row"><span class="city-key" style="--district-color:${selected.color}"></span><h2 id="city-detail-title" tabindex="-1">${esc(selected.title)}</h2></div><div class="city-detail-value">${esc(selected.value)}</div><p>${esc(selected.description)}</p>
  ${selected.kind==='project'?projectInspector(selected):`<ul>${selected.lines.slice(0,8).map(line=>`<li>${esc(line)}</li>`).join('')||'<li>Your work will appear here as the week unfolds.</li>'}</ul>`}
  <a class="primary" href="${esc(selected.href)}" ${selected.project?.info?'target="_blank" rel="noopener"':''}>${selected.action}</a><div class="city-inspector-note">${selected.island?'Each island is a current project snapshot. Readme-derived suggestions are labeled; nothing is changed in your repository.':'Building heights are a visual guide. The numbers above are your recorded progress.'}</div></section>
  <div class="city-scene-footer"><p>Drag to orbit · Scroll / pinch to zoom · Select a building or island</p><div><button id="city-reset" class="secondary">View all islands</button><button id="city-toggle-details" class="secondary" aria-expanded="${detailsOpen}">${detailsOpen?'Hide details':'Show details'}</button><button id="city-motion" class="secondary" aria-pressed="${animate}">${animate?'Pause city':'Animate city'}</button></div></div></section></div>
  <div class="city-project-toolbar"><label>Project islands<select id="city-project-picker" aria-label="Choose a project island"><option value="">Choose a project…</option>${model.allProjects.map(p=>`<option value="${esc(p.id)}" ${p.id===selected.id?'selected':''}>${esc(p.title)}</option>`).join('')}</select></label><div class="city-island-pagination"><button class="secondary" id="city-islands-prev" ${model.projectPage===0?'disabled':''}>Previous islands</button><span>${model.projectsTotal?model.projectPage*6+1:0}–${Math.min(model.projectsTotal,(model.projectPage+1)*6)} of ${model.projectsTotal}</span><button class="secondary" id="city-islands-next" ${model.projectPage+1>=model.projectPages?'disabled':''}>Next islands</button></div><p class="city-beacon-legend"><span style="--beacon:#efc77b">Building / active</span><span style="--beacon:#70e3c8">Shipped / released</span><span style="--beacon:#b49aff">Idea</span><span style="--beacon:#8caaf0">Undeclared</span><span style="--beacon:#8d98ad">Archived</span></p></div>
  <div class="city-districts" role="group" aria-label="Explore city districts">${model.buildings.filter(b=>b.kind!=='day').map(b=>`<button class="city-district ${b.id===selected.id?'selected':''}" data-city-select="${esc(b.id)}" aria-pressed="${b.id===selected.id}" style="--district-color:${b.color}"><span></span>${esc(b.label)}</button>`).join('')}</div>
  <section class="city-week-strip"><div class="card-title"><h2>Seven days. Your own pace.</h2><a href="#plan" class="text-button">Open study plan</a></div><div class="city-day-buttons">${model.buildings.filter(b=>b.kind==='day').map(b=>`<button data-city-select="${b.id}" class="${b.id===selected.id?'selected':''}" aria-pressed="${b.id===selected.id}"><b>${esc(b.label)}</b><span>${esc(b.value)}</span></button>`).join('')}</div></section>
  <div class="city-bottom-note"><blockquote>“${esc(model.quote)}”</blockquote><p>A fresh city grows each Monday from that week's logs. Project islands show current status from your project lab and available public GitHub repositories. README capabilities are documented claims, not a code audit.</p></div></section>`;
}
