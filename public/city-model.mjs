import {buildJourneyModel,renderJourney} from './city-journey.mjs';
import {agendaView,combinedCalendar} from './connections.mjs';
import {projectInspector} from './project-inspector.mjs';
import {cityProjects} from './github-projects.mjs';
import {summarizeWeek,localDay,dailyPrompt} from './weekly-overview.mjs';
import {formatDuration} from './study-timer.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function buildCityModel({state,gh,commitFeed,now=new Date(),projectPage=0,connections=null,mailNotice=false,journey=false}) {
  const week=summarizeWeek(state,gh.status==='ready'?gh.events:[],commitFeed.status==='ready'?commitFeed.items:[],now);
  const date=localDay(week.start);
  const seed=[...date].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,7);
  const buildings=week.days.map((d,i)=>({id:`day-${d.key}`,kind:'day',label:d.date.toLocaleDateString(undefined,{weekday:'short'}),dayNumber:d.date.getDate(),date:d.key,title:d.date.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}),x:(i-3)*6,z:14,width:3.2,depth:3.2,height:1+Math.min(10,d.seconds/1800),color:d.today?'#2f7ed3':'#69a7b9',active:d.seconds>0||d.tasks.some(t=>t.done),
    value:formatDuration(d.seconds),description:d.future?'A new block waiting for your next session.':d.seconds?'This tower grows with recorded study time. Priorities appear below; they do not add study time.':'A foundation is ready. Your first study session will begin building it.',
    lines:[...d.tasks.map(t=>`${t.done?'Done':'Planned'} · ${t.title}`),...d.sessions.map(s=>`${s.topic} · ${formatDuration(s.seconds??Math.round(s.minutes*60))}`)],href:'#plan',action:'Open study plan'}));
  buildings.push({id:'study',kind:'study',label:'STUDY DISTRICT',title:'Learning tower',x:-16,z:-7,width:5,depth:5,height:3+Math.min(14,week.seconds/3600*1.4),color:'#5c85c5',active:week.seconds>0,value:formatDuration(week.seconds),description:`${Math.round(week.seconds/(state.goal*3600)*100)}% of your ${state.goal}-hour weekly goal. Height grows with study hours; the foundation is always here.`,lines:week.topics.map(([topic,s])=>`${topic} · ${formatDuration(s)}`),href:'#plan',action:'Continue studying'});
  const commitsKnown=commitFeed.status==='ready';
  buildings.push({id:'github',kind:'github',land:'github',label:'GITHUB ISLAND',title:'GitHub island',x:0,z:-53,width:5,depth:5,height:3+Math.min(12,week.events.length*.45+(commitsKnown?Math.min(25,commitFeed.total)*.25:0)),color:'#54a09c',active:week.events.length>0||commitsKnown&&commitFeed.total>0,value:commitsKnown?`${commitFeed.total} public commits`:'Commit data unavailable',description:`${gh.status==='ready'?week.events.length+' public events loaded.':'Public events '+(gh.status==='loading'?'are loading.':'are unavailable.')} Only this week's available public data powers this tower; private work is not included.`,lines:week.commits.slice(0,5).map(c=>c.commit.message.split('\n')[0]),href:'#github',action:'See GitHub activity'});
  const allProjects=cityProjects(state.projects,gh.repos||[],gh.readmes||{},now);
  const page=Math.max(0,Math.min(Math.floor(projectPage),Math.max(0,Math.ceil(allProjects.length/6)-1)));
  const projects=allProjects.slice(page*6,page*6+6);
  const palette=['#66a4b6','#8e93be','#b9a379','#ae889e','#7caa94','#789ec0'];
  projects.forEach((p,i)=>{
    const hash=[...(p.repo?.full_name||p.id)].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,17);
    const color=palette[hash%palette.length],status=p.status;
    const info=p.info;
    buildings.push({id:p.id,kind:'project',island:true,project:p,label:p.title,title:p.title,
      x:i<3?-51:51,z:(i%3-1)*26-4,width:4.5,depth:4.5,height:({Ideas:2.2,Building:7,Shipped:11,Archived:4,Unknown:4})[status]||4,
      color,beaconColor:({Ideas:'#b49aff',Building:'#efc77b',Shipped:'#70e3c8',Archived:'#8d98ad',Unknown:'#8caaf0'})[status]||'#8caaf0',
      active:!['Ideas','Archived'].includes(status),value:p.statusLabel,stage:status,description:p.description||'A project in your city.',
      lines:[p.statusSource,...(info?.features||[]),p.next?`Your next step · ${p.next}`:''].filter(Boolean),
      href:info?.url||'#projects',action:info?'View repository':'Open project lab'});
  });
  buildings.push({id:'reflection',kind:'reflection',label:'REFLECTION GARDEN',title:'Reflection garden',x:0,z:2,width:4,depth:4,height:1.5,color:'#efc77b',active:Boolean(state.reviews[date]),value:state.reviews[date]?'Reflection saved':'Room to reflect',description:dailyPrompt(now),lines:state.reviews[date]?[state.reviews[date].wins,state.reviews[date].learned,state.reviews[date].next].filter(Boolean):['Pause for a moment. What did this week teach you?'],href:'#review',action:'Visit your weekly reflection'});
  const upcoming=state.tasks.filter(t=>!t.done&&t.date>=localDay(now)).sort((a,b)=>a.date.localeCompare(b.date));
  const agenda=combinedCalendar(connections,now);
  buildings.push({id:'agenda',kind:'agenda',label:'CAMPUS CALENDAR',title:'Coming up',x:16,z:-7,width:6,depth:5,height:3.8,color:'#bb9166',active:upcoming.length>0||Boolean(agenda?.items?.length),value:`${upcoming.length} upcoming priorities`,description:agenda?.status==='ready'?`${agenda.items.length} calendar events loaded for the next 30 days, alongside your saved priorities.`:'Your planned assignments and priorities. Connect Google Calendar or import an Apple calendar to bring in upcoming events.',lines:[...(agenda?.items||[]).slice(0,4).map(e=>`${e.title} · ${new Date(e.start).toLocaleDateString()}`),...upcoming.slice(0,5).map(t=>`${t.date} · ${t.title}`)],href:'#connections',action:'Open connections'});
  const percent=Math.round(week.seconds/(state.goal*3600)*100);
  buildings.push({id:'goals',kind:'goals',label:'GOAL PAVILION',title:'Your weekly goal',x:0,z:-12,width:5,depth:4,height:2.5,color:'#779f8d',active:percent>=100,value:`${percent}% of ${state.goal} hours`,description:`${formatDuration(Math.max(0,state.goal*3600-week.seconds))} to your weekly study goal. This pavilion shows your target, while the daily towers show the time you recorded.`,lines:[`${week.done} of ${week.tasks.length} priorities completed this week`,`${week.studyDays} study days this week`],href:'#plan',action:'Set your pace'});
  const model={week,date,seed,buildings,connections,mailNotice,upcoming,goal:state.goal,quote:dailyPrompt(now),projectsShown:projects.length,projectsTotal:allProjects.length,allProjects,projectPage:page,projectPages:Math.max(1,Math.ceil(allProjects.length/6))};
  return journey?buildJourneyModel(model):model;
}

export function renderCityOverview(model,selection='study',animate=false){return renderJourney(model,animate);}
