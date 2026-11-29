import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzeRepository,cityProjects,createReadmeLoader} from '../public/github-projects.mjs';
import {buildCityModel,renderCityOverview} from '../public/city-model.mjs';
const now=new Date('2026-11-29T00:00:00Z');
const repo={id:1,name:'Item-Finder',full_name:'bryantphanvong11/Item-Finder',description:'Locate objects with a phone.',language:'Python',topics:['vision'],pushed_at:'2026-11-27T00:00:00Z',stargazers_count:2};
test('README extraction separates described capabilities and pending tasks and labels source',()=>{
 const text='# Item Finder\nStatus: Prototype\n## Features\n- Camera preview\n- [x] Object highlighting\n## Roadmap\n- [ ] Add low light tests\n```\n- [x] This code sample is not a feature\n```';
 const result=analyzeRepository(repo,{status:'ready',text},now);
 assert.deepEqual(result.features,['Camera preview','Object highlighting']);
 assert.equal(result.status.stage,'Building');assert.match(result.status.source,/not independently verified/);
 assert.equal(result.suggestions[0].text,'Add low light tests');assert.equal(result.suggestions[0].source,'Unchecked README task');
 assert.match(analyzeRepository(repo,null,now).status.source,/Inferred/);
 assert.equal(analyzeRepository(repo,{status:'ready',text:'> **Project status:** Initial public repository. More context.'},now).status.label,'Initial public repository.');
 assert.equal(analyzeRepository({...repo,archived:true},{status:'ready',text:'Status: Stable'},now).status.label,'Archived');
});
test('manual projects match repositories without duplication and preserve manually set status',()=>{
 const result=cityProjects([{id:'item',title:'Item Finder',status:'Ideas',next:'Try the camera'},{id:'idea',title:'New idea',status:'Ideas'}],[repo, {...repo,id:2,full_name:'bryantphanvong11/private',private:true}],{},now);
 assert.equal(result.length,2);assert.equal(result[0].id,'project-item');assert.equal(result[0].status,'Ideas');assert.equal(result[0].repo.full_name,repo.full_name);
 assert.equal(result[1].info,null);
});
test('README loader reads UTF-8 GitHub contents, caches, deduplicates, and refreshes on demand',async()=>{
 let count=0;const storage=new Map();const text='## Features\n- Find a café';
 const loader=createReadmeLoader({now:()=>123,storage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},fetcher:async(url,options)=>{
  count++;assert.equal(url,'https://api.github.com/repos/bryantphanvong11/Item-Finder/readme');assert.equal(options.headers.Authorization,undefined);
  return {ok:true,status:200,json:async()=>({size:100,encoding:'base64',path:'README.md',content:Buffer.from(text).toString('base64')})};
 }});
 const [a,b]=await Promise.all([loader.load(repo.full_name),loader.load(repo.full_name)]);assert.equal(count,1);assert.equal(a.text,text);assert.deepEqual(a,b);
 await loader.load(repo.full_name);assert.equal(count,1);await loader.load(repo.full_name,{force:true});assert.equal(count,2);
 await assert.rejects(()=>loader.load('../secrets'));
});
test('missing READMEs and API limits stay distinguishable and do not fabricate features',async()=>{
 for(const [status,expected] of [[404,'missing'],[403,'rate-limited'],[429,'rate-limited'],[500,'error']]){
  const loader=createReadmeLoader({fetcher:async()=>({ok:false,status})});const result=await loader.load(repo.full_name);
  assert.equal(result.status,expected);assert.deepEqual(analyzeRepository(repo,result,now).features,[]);
 }
});
test('every visible project has a separate island and every project is reachable through pagination',()=>{
 const state={goal:10,username:'bryantphanvong11',tasks:[],sessions:[],reviews:{},projects:[]};
 const repos=Array.from({length:9},(_,i)=>({...repo,id:i,name:`Repo-${i}`,full_name:`bryantphanvong11/Repo-${i}`}));
 const args={state,gh:{status:'ready',events:[],repos},commitFeed:{status:'ready',items:[],total:0},now};
 const first=buildCityModel(args),second=buildCityModel({...args,projectPage:1});
 assert.equal(first.projectsTotal,9);assert.equal(first.projectPages,2);
 const islands=first.buildings.filter(b=>b.island);assert.equal(islands.length,6);assert.equal(new Set(islands.map(b=>`${b.x},${b.z}`)).size,6);
 assert.ok(islands.every(b=>Math.abs(b.x)>30));assert.equal(second.buildings.filter(b=>b.island).length,3);
 const html=renderCityOverview(first,islands[0].id);assert.ok(html.indexOf('class="city-inspector')>html.indexOf('class="city-viewport'));
 assert.ok(html.includes('README intelligence'));assert.ok(html.includes('Repo-8'));assert.ok(html.includes('id="city-toggle-details"'));
});
test('untrusted README text stays escaped and does not become active markup',()=>{
 const info=analyzeRepository(repo,{status:'ready',text:'## Features\n- <img src=x onerror=alert(1)>Safe\n- [x] **Done**'},now);
 assert.deepEqual(info.features,['Safe','Done']);
});
