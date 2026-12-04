import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chapterProgress,blendJourneyPose,citySceneKey} from '../public/city-tour.mjs';
import {buildCityModel,renderCityOverview} from '../public/city-model.mjs';
const model=()=>buildCityModel({state:{username:'test',goal:10,tasks:[],sessions:[],reviews:{},projects:['Building','Ideas','Shipped','Archived'].map((status,i)=>({id:'p'+i,title:status,status}))},gh:{status:'ready',events:[],repos:[]},commitFeed:{status:'ready',items:[],total:0},now:new Date(2026,10,28,12),journey:true});
test('native journey follows the agreed chapter order and only Shipped projects are completed',()=>{
 const m=model(),ids=m.chapters.map(b=>b.id);assert.equal(ids[0],'study');assert.deepEqual(ids.slice(1,8),m.buildings.filter(b=>b.kind==='day').map(b=>b.id));assert.deepEqual(ids.slice(8),['github','active-projects','project-ideas','shipped-projects','agenda','goals']);
 const shipped=m.buildings.find(b=>b.id==='shipped-projects');assert.equal(shipped.projects.length,1);assert.equal(shipped.projects[0].status,'Shipped');assert.equal(m.buildings.filter(b=>b.island).length,3);
 const html=renderCityOverview(m);assert.ok(html.includes('journey-stage'));assert.ok(html.includes('data-chapter-index'));assert.ok(!html.includes('city-tour-next'));assert.ok(!html.includes('city-tour-mode'));
});
test('page positions reverse immediately without inertia gating or queued steps',()=>{
 const anchors=[100,400,700,1000];assert.equal(chapterProgress(anchors,250),.5);assert.equal(chapterProgress(anchors,700),2);assert.equal(chapterProgress(anchors,250),.5);assert.equal(chapterProgress(anchors,1000),3);assert.equal(chapterProgress(anchors,-1),0);assert.equal(chapterProgress(anchors,5000),3);assert.equal(chapterProgress([],100),0);
});
test('camera pose retraces the exact curve when scroll direction reverses',()=>{
 const m=model(),ids=m.chapters.map(b=>b.id),middle=blendJourneyPose(m.buildings,ids,2.4);blendJourneyPose(m.buildings,ids,8.9);assert.deepEqual(blendJourneyPose(m.buildings,ids,2.4),middle);assert.deepEqual(blendJourneyPose(m.buildings,ids,-10),blendJourneyPose(m.buildings,ids,0));assert.ok(middle.position.every(Number.isFinite));
});
test('README text never changes scene geometry keys; actual terrain/tower changes do',()=>{
 const m=model(),key=citySceneKey(m);m.chapters[0].description='Updated text';assert.equal(citySceneKey(m),key);m.buildings[0].height++;assert.notEqual(citySceneKey(m),key);
});
function rgb(hex){let s=hex.replace('#','');if(s.length===3)s=s.split('').map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255).concat(s.length===8?parseInt(s.slice(6,8),16)/255:1);}
function over(f,b){return f.slice(0,3).map((c,i)=>c*f[3]+b[i]*(1-f[3])).concat(1);}
function luminance(c){return c.slice(0,3).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);}
function contrast(a,b){const values=[luminance(a),luminance(b)].sort((a,b)=>b-a);return (values[0]+.05)/(values[1]+.05);}
test('both palettes maintain readable primary, secondary, and link text on glass surfaces',()=>{
 const css=readFileSync(new URL('../public/style.css',import.meta.url),'utf8');
 for(const selector of [':root',':root[data-theme="dark"]']){const block=css.slice(css.indexOf(selector+' {')).split('}')[0],tokens=Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[\da-f]+);/g)].map(m=>[m[1],rgb(m[2])]));
  for(const surface of ['glass','glass-strong','surface','field'])for(const text of ['ink','muted','accent']){const ratio=contrast(tokens[text],over(tokens[surface],tokens.bg));assert.ok(ratio>=4.5,`${selector} ${text} on ${surface}: ${ratio}`);}
 }
});

test('overview resumes at the spatially nearest chapter, including project islands',async()=>{
 const {nearestJourneyChapter}=await import('../public/city-tour.mjs');
 const chapters=model().chapters;
 for(let i=0;i<chapters.length;i++)assert.equal(nearestJourneyChapter(chapters,[chapters[i].x,100,chapters[i].z]),i);
 const shipped=chapters.findIndex(b=>b.id==='shipped-projects');
 assert.equal(nearestJourneyChapter(chapters,[-50,0,27]),shipped);
 assert.equal(nearestJourneyChapter([], [0,0,0]),0);
});

test('city stays wide until actual scrolling, resumes nearby, reverses and resets without remounting',async()=>{
 const vm=await import('node:vm');
 const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const fn=source.slice(source.indexOf('function bindPageJourney(scene){'),source.indexOf('\nfunction bindCity(){'));
 let y=0,callback,overview=false,wide=0,poses=[],removed=[];
 const events=new Map(),button={},caption={};
 const chapters=Array.from({length:14},(_,i)=>({getBoundingClientRect:()=>({top:i*1000-y,height:1000}),classList:{toggle(){}}}));
 const links=chapters.map((_,i)=>({dataset:{chapterJump:String(i)},setAttribute(){},removeAttribute(){}}));
 const root={classList:{add(){overview=true},remove(){overview=false}},getBoundingClientRect:()=>({top:-y,bottom:14000-y})};
 const context=vm.createContext({chapterProgress,currentCityModel:()=>({chapters:chapters.map((_,i)=>({id:'tower'+i,title:'Tower '+i}))}),citySelection:null,cityJourneyProgress:0,
  $:s=>s==='#city-journey'?root:s==='#journey-overview'?button:caption,
  document:{querySelectorAll:s=>s==='[data-chapter-index]'?chapters:links},
  window:{get scrollY(){return y},innerHeight:1000,scrollTo:({top})=>{y=top},addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:name=>removed.push(name)},
  requestAnimationFrame:fn=>{callback=fn;return 1},cancelAnimationFrame(){},
  scene:{showOverview(){wide++},nearestChapter:()=>10,setProgress:p=>poses.push(p)}
 });
 const cleanup=vm.runInContext(fn+';bindPageJourney(scene)',context);
 assert.equal(overview,true);assert.equal(wide,1);assert.deepEqual(poses,[]);
 events.get('resize')();callback();assert.deepEqual(poses,[]);
 y=20;events.get('scroll')();callback();assert.equal(poses.at(-1),10);assert.equal(y,10000);assert.equal(overview,false);
 y=10500;events.get('scroll')();callback();assert.equal(poses.at(-1),10.5);
 y=10250;events.get('scroll')();callback();assert.equal(poses.at(-1),10.25);
 button.onclick();assert.equal(overview,true);assert.equal(wide,2);
 links[12].onclick({preventDefault(){}});assert.equal(overview,false);assert.equal(poses.at(-1),12);assert.equal(caption.textContent,'Tower 12');
 cleanup();assert.deepEqual(removed,['scroll','resize']);assert.equal(button.onclick,null);
});
