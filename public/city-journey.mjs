import {projectInspector} from './project-inspector.mjs';
import {formatDuration} from './study-timer.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function buildJourneyModel(model){
 if(model.journey)return model;
 const groups=[['active-projects','Building','Active projects',-26,'#65b7df'],['project-ideas','Ideas','Project ideas',0,'#a29be5'],['shipped-projects','Shipped','Completed projects',26,'#67cbb3']].map(([id,stage,title,z,color])=>{
 const projects=model.allProjects.filter(p=>p.status===stage);
 return {id,kind:'project',island:true,stage,label:title,title,x:-51,z,width:5,depth:5,height:stage==='Ideas'?3:stage==='Shipped'?10:7,color,beaconColor:color,active:projects.length>0,value:`${projects.length} ${stage==='Shipped'?'shipped':'in this collection'}`,description:stage==='Shipped'?'Projects marked Shipped in your project lab or released in the available README status.':stage==='Ideas'?'A place for the things you want to try next.':'The projects you are currently building, based on available project status.',lines:projects.map(p=>p.title),projects,href:'#projects',action:'Open project lab'};
 });
 const buildings=[...model.buildings.filter(b=>b.kind!=='project'),...groups];
 const ids=['study',...buildings.filter(b=>b.kind==='day').map(b=>b.id),'github',...groups.map(g=>g.id),'agenda','goals'];
 const chapters=ids.map(id=>buildings.find(b=>b.id===id)).filter(Boolean);
 return {...model,buildings,chapters,journey:true};
}
function projectList(b){
 return b.projects.length?b.projects.map(p=>`<details class="journey-project" data-project-id="${esc(p.id)}" ${p.repo?`data-readme-load="${esc(p.repo.full_name)}"`:''}><summary><span>${esc(p.title)}</span><small>${esc(p.statusLabel)}</small></summary><p class="city-source-note">${esc(p.statusSource)}</p><p>${esc(p.description||'Your next project.')}</p>${projectInspector({project:p})}${p.info?`<a class="text-button" href="${esc(p.info.url)}" target="_blank" rel="noopener">Open repository</a>`:''}</details>`).join(''):`<p class="journey-empty">${b.stage==='Ideas'?'Your next idea can start here.':b.stage==='Shipped'?'Your shipped projects will appear here. Archived and undeclared repositories are not counted as completed.':'Room for your next build. Projects with an undeclared status are available on the GitHub page.'}</p>`;
}
export function renderJourneyCard(model,b,index){
 const daily=b.kind==='day';
 return `<div class="journey-card" data-card-id="${esc(b.id)}"><div class="journey-chapter-label">${daily?'DAILY STUDY BREAKDOWN':({study:'WEEKLY STUDY',github:'GITHUB COMMITS',agenda:'UPCOMING ASSIGNMENTS',goals:'YOUR GOALS'})[b.kind]||b.label.toUpperCase()}</div><h2>${esc(b.title)}</h2><div class="journey-value">${esc(b.value)}</div><p>${esc(b.description)}</p>${b.kind==='project'?projectList(b):`<ul>${b.lines.slice(0,8).map(line=>`<li>${esc(line)}</li>`).join('')||'<li>Your recorded progress will appear here.</li>'}</ul>`}${b.kind==='study'?`<progress max="${model.goal*3600}" value="${Math.min(model.goal*3600,model.week.seconds)}" aria-label="Weekly study goal"></progress><p class="journey-meta">${model.week.studyDays} study days · ${model.week.done} priorities complete</p>`:''}<a class="primary" href="${esc(b.href)}">${esc(b.action)}</a><span class="journey-step">${index+1} / ${model.chapters.length}</span></div>`;
}
export function renderJourney(model,animate=false){
 model=buildJourneyModel(model);
 return `<section class="progress-city page-journey"><div class="city-heading"><div><div class="eyebrow">YOUR WEEK, ONE CHAPTER AT A TIME</div><h1>Follow your <em>progress.</em></h1><p class="sub">Scroll down to explore your island. Scroll back to revisit any chapter.</p></div><button class="secondary" id="city-summary">Summary view</button></div>
 <div class="city-journey" id="city-journey"><div class="journey-stage"><div class="city-viewport"><canvas id="city-canvas" aria-label="3D study island. Camera follows page scrolling; all statistics are available in the chapter cards."></canvas><div id="city-fallback" class="city-fallback" hidden><h2>The 3D scene could not load</h2><p>Your study and project chapters remain available as you scroll.</p></div><div class="journey-hud"><span>THIS WEEK</span><strong>${formatDuration(model.week.seconds)}</strong><small>of ${model.goal} study hours</small>${model.mailNotice?'<button id="journey-mail" class="text-button">Mail update</button>':''}</div><div class="journey-scene-caption"><span id="journey-current">Weekly study</span><p>Scroll to explore. Backtrack anytime.</p><button id="journey-motion" class="secondary" aria-pressed="${animate}">${animate?'Pause scenery':'Animate scenery'}</button></div><div class="journey-rail" aria-label="Journey chapters">${model.chapters.map((b,i)=>`<a href="#chapter-${esc(b.id)}" data-chapter-jump="${i}" aria-label="Go to ${esc(b.title)}" ${i===0?'aria-current="step"':''}><span></span><span class="journey-rail-title">${esc(b.title)}</span></a>`).join('')}</div></div></div>
 <div class="journey-chapters">${model.chapters.map((b,i)=>`<article class="journey-chapter" id="chapter-${esc(b.id)}" data-chapter-index="${i}" data-scene-id="${esc(b.id)}" aria-label="${esc(b.title)}">${renderJourneyCard(model,b,i)}</article>`).join('')}</div></div>
 <div class="city-bottom-note"><p>A new study week starts each Monday. Project collections use current status; GitHub data is public only. Scenery is decorative. README capabilities are documented claims, not a code audit.</p></div></section>`;
}
