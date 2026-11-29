import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCityModel,renderCityOverview} from '../public/city-model.mjs';
import {renderOverview} from '../public/overview.mjs';
const now=new Date(2026,10,28,18);
const state=()=>({username:'bryantphanvong11',goal:10,tasks:[],sessions:[],projects:[],reviews:{}});
const build=(s,time=now)=>buildCityModel({state:s,gh:{status:'ready',events:[]},commitFeed:{status:'ready',total:0,items:[]},now:time});
test('city grows from actual study seconds, then starts a new week fresh',()=>{
 const s=state(),empty=build(s);s.sessions.push({id:'session',date:'2026-11-28',topic:'Java',seconds:3600,minutes:60});
 s.tasks.push({id:'task',date:'2026-11-28',title:'Learn Java',done:true});const active=build(s);
 assert.ok(active.buildings.find(b=>b.id==='study').height>empty.buildings.find(b=>b.id==='study').height);
 assert.ok(active.buildings.find(b=>b.id==='day-2026-11-28').height>empty.buildings.find(b=>b.id==='day-2026-11-28').height);
 assert.equal(active.week.seconds,3600);
 const nextWeek=build(s,new Date(2026,10,30,12));assert.equal(nextWeek.week.seconds,0);assert.notEqual(nextWeek.seed,active.seed);
 assert.equal(s.sessions.length,1);assert.deepEqual(build(s).buildings,active.buildings);
});
test('project landmarks reflect status and retain current-status disclosure',()=>{
 const s=state();s.projects=['Ideas','Building','Shipped'].map((status,i)=>({id:`project-${i}`,title:status,status,next:'Build next',description:'My project'}));
 const projects=build(s).buildings.filter(b=>b.kind==='project');
 const height=status=>projects.find(p=>p.value===status).height;
 assert.ok(height('Shipped')>height('Building'));assert.ok(height('Building')>height('Ideas'));
 assert.ok(projects.every(p=>p.project.statusSource.includes('project lab')));
});
test('city defaults to a full 3D canvas with equivalent keyboard controls and escaped project content',()=>{
 const s=state();s.projects=[{id:'safe-id',title:'<script>bad</script>',description:'<img src=x>',status:'Building'}];
 const model=build(s);const html=renderCityOverview(model,'project-safe-id');
 assert.ok(html.includes('id="city-canvas"'));assert.ok(html.includes('data-city-select="project-safe-id"'));
 assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<img src=x>'));assert.ok(html.includes('id="city-summary"'));
 const args={state:s,gh:{status:'error',events:[]},commitFeed:{status:'error',items:[],total:null},now};
 assert.ok(renderOverview(args).includes('progress-city'));
 assert.ok(renderOverview({...args,cityMode:false}).includes('week-calendar'));
 assert.ok(!renderOverview(args).includes('id="study-timer"'));
});

test('daily towers are chronological, study-only, and separate from project activity',()=>{
 const s=state();s.tasks=[{id:'priority',date:'2026-11-28',title:'Finish assignment',done:true}];
 const empty=build(s),days=empty.buildings.filter(b=>b.kind==='day');assert.equal(days.length,7);
 assert.deepEqual(days.map(b=>b.date),['2026-11-23','2026-11-24','2026-11-25','2026-11-26','2026-11-27','2026-11-28','2026-11-29']);
 assert.ok(days.every((b,i)=>i===0||b.x>days[i-1].x));assert.equal(days[5].height,1);
 const github=empty.buildings.find(b=>b.kind==='github');assert.equal(github.land,'github');assert.ok(github.z< -40);
 assert.ok(empty.buildings.find(b=>b.kind==='agenda'));assert.ok(empty.buildings.find(b=>b.kind==='goals'));
});
