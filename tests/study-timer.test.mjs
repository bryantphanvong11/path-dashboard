import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStudyTimer,formatDuration,sessionSeconds} from '../public/study-timer.mjs';
import {validState,applyOps,diff} from '../worker/progress.mjs';

function fixture(start=new Date(2026,10,28,12).getTime()) {
  let now=start, count=0;
  const sessions=new Map();
  const timer=createStudyTimer({now:()=>now,id:()=>`timer-${++count}`,onCheckpoint:r=>sessions.set(r.id,r)});
  return {timer,sessions,advance(ms){now+=ms;timer.checkpoint();}};
}
test('tracks elapsed seconds rather than interval ticks and stops idempotently',()=>{
  const f=fixture();assert.equal(f.timer.start('Java'),true);
  assert.equal(f.timer.start('Duplicate'),false);
  f.advance(1250);assert.equal(f.timer.elapsed,1);
  f.advance(6850);assert.equal(f.timer.elapsed,8);
  assert.equal([...f.sessions.values()][0].seconds,8);
  assert.equal(f.timer.stop(),8);f.advance(60000);
  assert.equal(f.timer.elapsed,8);assert.equal(f.timer.stop(),8);
  assert.equal(f.timer.running,false);
});
test('does not create zero-second sessions and starts each new session fresh',()=>{
  const f=fixture();assert.equal(f.timer.start('   '),false);
  f.timer.start('Java');f.advance(400);f.timer.stop();assert.equal(f.sessions.size,0);
  f.timer.start('Maps');f.advance(2100);f.timer.stop();
  assert.equal(f.sessions.size,1);assert.equal([...f.sessions.values()][0].topic,'Maps');
  const reopened=fixture();assert.equal(reopened.timer.running,false);assert.equal(reopened.timer.elapsed,0);
});
test('splits a session at local midnight and attributes seconds to the right day',()=>{
  const f=fixture(new Date(2026,10,28,23,59,58).getTime());f.timer.start('Java');f.advance(5000);
  const records=[...f.sessions.values()];
  assert.deepEqual(records.map(r=>[r.date,r.seconds]),[['2026-11-28',2],['2026-11-29',3]]);
  f.advance(1000);assert.equal(f.sessions.size,2);assert.equal([...f.sessions.values()][1].seconds,4);
});
test('second-precision sessions sync and replay without duplicating; legacy minutes still work',()=>{
  const before={version:1,username:'bryantphanvong11',goal:10,tasks:[],sessions:[],projects:[],reviews:{}};
  const f=fixture();f.timer.start('Java');f.advance(1000);
  const after={...before,sessions:[...f.sessions.values()]};
  assert.equal(validState(after),true);
  const ops=diff(before,after);assert.deepEqual(applyOps(applyOps(before,ops),ops),after);
  assert.equal(sessionSeconds({minutes:30}),1800);
  assert.equal(formatDuration(3661),'01:01:01');
  for(const seconds of [0,-1,1.5,86401])assert.equal(validState({...after,sessions:[{...after.sessions[0],seconds,minutes:seconds/60}]}),false);
  assert.equal(validState({...after,sessions:[{...after.sessions[0],minutes:30}]}),false);
});
