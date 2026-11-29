import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeWeek,weekBounds,localDay,dailyPrompt} from '../public/weekly-overview.mjs';
import {renderOverview} from '../public/overview.mjs';
const now=new Date(2026,10,28,18);
const seed=()=>({goal:10,username:'bryantphanvong11',tasks:[],sessions:[],projects:[],reviews:{}});
test('weekly calendar covers Monday through Sunday including month boundaries',()=>{
 const week=summarizeWeek(seed(),[],[],new Date(2026,10,1,12));
 assert.deepEqual(week.days.map(d=>d.key),['2026-10-26','2026-10-27','2026-10-28','2026-10-29','2026-10-30','2026-10-31','2026-11-01']);
 assert.equal(localDay(weekBounds(new Date(2026,10,1,12)).end),'2026-11-02');
});
test('weekly totals exclude other weeks and future logs, preserve planned tasks, and group study topics',()=>{
 const state=seed();state.sessions=[{date:'2026-11-23',topic:'Java',minutes:30},{date:'2026-11-28',topic:'Java',seconds:61,minutes:61/60},{date:'2026-11-22',topic:'Old',minutes:60},{date:'2026-11-29',topic:'Future',minutes:60}];
 state.tasks=[{date:'2026-11-23',done:true},{date:'2026-11-29',done:false},{date:'2026-11-22',done:true}];
 const week=summarizeWeek(state,[],[],now);
 assert.equal(week.seconds,1861);assert.equal(week.studyDays,2);assert.equal(week.done,1);assert.equal(week.tasks.length,2);
 assert.deepEqual(week.topics,[['Java',1861]]);assert.equal(week.days[6].tasks.length,1);assert.equal(week.days[6].seconds,0);
});
test('commit records and activity events stay distinct and use local day boundaries',()=>{
 const timestamp=new Date(2026,10,28,12).toISOString();
 const week=summarizeWeek(seed(),[{created_at:timestamp,type:'PushEvent'}],[{commit:{author:{date:timestamp}}}],now);
 assert.equal(week.events.length,1);assert.equal(week.commits.length,1);
 assert.equal(week.days[5].events.length,1);assert.equal(week.days[5].commits.length,1);
});
test('overview is a read-only weekly summary, escapes content, and distinguishes missing GitHub data from zero',()=>{
 const state=seed();state.projects=[{title:'<img src=x>',status:'Building',next:'Learn Java'}];
 const html=renderOverview({state,gh:{status:'error',events:[]},commitFeed:{status:'error',items:[],total:null},now,cityMode:false});
 assert.ok(html.includes('week-calendar'));assert.ok(html.includes('Where your time went'));
 assert.ok(!html.includes('id="study-timer"'));assert.ok(!html.includes('data-task='));
 assert.ok(html.includes('&lt;img src=x&gt;'));assert.ok(html.includes('Commit search is unavailable'));
 assert.ok(html.includes('No study sessions recorded'));assert.ok(dailyPrompt(now).length>20);
});
