import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cityTourStops,nextTourStop,createTourWheel,citySceneKey} from '../public/city-tour.mjs';
import {buildCityModel,renderCityOverview} from '../public/city-model.mjs';
const model=()=>buildCityModel({state:{username:'test',goal:10,tasks:[],sessions:[],reviews:{},projects:Array.from({length:8},(_,i)=>({id:'p'+i,title:'Project '+i,status:'Ideas'}))},gh:{status:'ready',events:[],repos:[]},commitFeed:{status:'ready',items:[],total:0},now:new Date(2026,10,28,12)});
test('tour orders study days chronologically, then goals/calendar/reflection/GitHub and all projects',()=>{
 const m=model(),ids=cityTourStops(m).map(b=>b.id);assert.equal(ids[0],'study');assert.deepEqual(ids.slice(1,8),m.buildings.filter(b=>b.kind==='day').map(b=>b.id));assert.deepEqual(ids.slice(8,12),['goals','agenda','reflection','github']);assert.equal(ids.length,20);assert.equal(new Set(ids).size,20);
 assert.equal(nextTourStop(m,'study',-1),null);assert.equal(nextTourStop(m,ids.at(-1),1),null);assert.equal(nextTourStop(m,'study',1),ids[1]);assert.equal(nextTourStop(m,'goals',-1),ids[7]);
});
test('wheel accumulator rejects trackpad momentum and resumes after a quiet gesture',()=>{
 let clock=0;const wheel=createTourWheel({now:()=>clock});assert.equal(wheel.feed(20),0);clock+=20;assert.equal(wheel.feed(55),1);
 for(let i=0;i<30;i++){clock+=40;assert.equal(wheel.feed(100),0);}
 clock+=250;assert.equal(wheel.feed(80),1);clock+=1100;assert.equal(wheel.feed(-5,1),-1);
 wheel.reset();assert.equal(wheel.feed(NaN),0);assert.equal(wheel.feed(0),0);
});
test('README, stats wording and selection do not invalidate scene geometry; actual heights and themes do',()=>{
 const m=model(),key=citySceneKey(m);m.buildings[0].description='Updated text';m.allProjects[0].next='Read the docs';assert.equal(citySceneKey(m),key);m.buildings[0].height+=1;assert.notEqual(citySceneKey(m),key);assert.notEqual(citySceneKey(m,'dark'),citySceneKey(m,'light'));
 const html=renderCityOverview(m);assert.ok(html.includes('id="city-tour-next"'));assert.ok(html.includes('id="city-tour-prev"'));assert.ok(html.includes('aria-live="polite"'));assert.ok(html.includes('Free explore'));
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
