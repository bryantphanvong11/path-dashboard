import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCalendar} from '../src/calendar-import.js';
import {readAppleCalendar} from '../public/apple-calendar.mjs';
const now=new Date('2026-12-04T00:00:00Z');
const calendar=events=>`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Path Test//EN\r\n${events}\r\nEND:VCALENDAR`;
const event=(uid,body)=>`BEGIN:VEVENT\r\nUID:${uid}\r\n${body}\r\nEND:VEVENT`;
test('private ICS import reads folded titles, escaped text and all-day exclusive end dates',()=>{
 const c=calendar(event('a','DTSTART;VALUE=DATE:20261205\r\nDTEND;VALUE=DATE:20261206\r\nSUMMARY:Course\\, project\r\n  due')+'\r\n'+event('old','DTSTART;VALUE=DATE:20261203\r\nDTEND;VALUE=DATE:20261204\r\nSUMMARY:Ended'));
 const result=parseCalendar(c,new Date(2026,11,4,0));assert.equal(result.items.length,1);assert.equal(result.items[0].title,'Course, project due');assert.equal(result.items[0].allDay,true);assert.equal(result.items[0].start,'2026-12-05T00:00:00');assert.equal(result.items[0].source,'Apple Calendar');assert.equal(result.partial,false);
});
test('recurring Apple events honor EXDATE, moved and cancelled exceptions without mixing UIDs',()=>{
 const result=parseCalendar(calendar([
 event('a','DTSTART:20261204T180000Z\r\nDTEND:20261204T190000Z\r\nRRULE:FREQ=DAILY;COUNT=5\r\nEXDATE:20261205T180000Z\r\nSUMMARY:Study'),
 event('a','RECURRENCE-ID:20261206T180000Z\r\nDTSTART:20261206T200000Z\r\nDTEND:20261206T210000Z\r\nSUMMARY:Moved'),
 event('a','RECURRENCE-ID:20261207T180000Z\r\nDTSTART:20261207T180000Z\r\nDTEND:20261207T190000Z\r\nSTATUS:CANCELLED'),
 event('b','DTSTART:20261204T100000Z\r\nSUMMARY:Other series\r\nRRULE:FREQ=DAILY;COUNT=1'),
 ].join('\r\n')),now);
 assert.equal(result.items.filter(e=>e.title==='Study').length,2);assert.equal(result.items.find(e=>e.title==='Moved').start,'2026-12-06T20:00:00.000Z');assert.equal(result.items.filter(e=>e.title==='Other series').length,1);assert.equal(result.partial,false);
});
test('exported VTIMEZONE keeps local recurrence times correct across daylight saving',()=>{
 const timezone='BEGIN:VTIMEZONE\r\nTZID:America/Los_Angeles\r\nBEGIN:STANDARD\r\nDTSTART:19701101T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU\r\nTZOFFSETFROM:-0700\r\nTZOFFSETTO:-0800\r\nEND:STANDARD\r\nBEGIN:DAYLIGHT\r\nDTSTART:19700308T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU\r\nTZOFFSETFROM:-0800\r\nTZOFFSETTO:-0700\r\nEND:DAYLIGHT\r\nEND:VTIMEZONE';
 const result=parseCalendar(calendar(timezone+'\r\n'+event('dst','DTSTART;TZID=America/Los_Angeles:20261031T090000\r\nDTEND;TZID=America/Los_Angeles:20261031T100000\r\nRRULE:FREQ=DAILY;COUNT=3\r\nSUMMARY:Class')),new Date('2026-10-31T00:00:00Z'));
 assert.deepEqual(result.items.map(e=>e.start),['2026-10-31T16:00:00.000Z','2026-11-01T17:00:00.000Z','2026-11-02T17:00:00.000Z']);
});
test('bad files are rejected and unsupported timezones or high-frequency recurrences are disclosed',()=>{
 assert.throws(()=>parseCalendar('not ics',now),/valid .ics/);assert.throws(()=>parseCalendar('a'.repeat(1000001),now),/1 MB/);
 const result=parseCalendar(calendar(event('badzone','DTSTART;TZID=Unknown/Place:20261205T100000\r\nSUMMARY:Unsupported')+'\r\n'+event('fast','DTSTART:20261205T100000Z\r\nRRULE:FREQ=SECONDLY\r\nSUMMARY:Too frequent')),now);
 assert.equal(result.items.length,0);assert.equal(result.skipped,2);assert.equal(result.partial,true);
});
test('calendar parsing worker is terminated after success and timeout; file bytes are never fetched',async()=>{
 let terminated=0,worker;const factory=()=>worker={terminate(){terminated++},postMessage(data){assert.ok(data.text.includes('VCALENDAR'));queueMicrotask(()=>this.onmessage({data:{result:{items:[]}}}));}};
 const file={name:'Private.ics',size:100,text:async()=>calendar('')};assert.deepEqual(await readAppleCalendar(file,{workerFactory:factory,now:+now}),{items:[]});assert.equal(terminated,1);
 await assert.rejects(readAppleCalendar(file,{workerFactory:()=>({terminate(){terminated++},postMessage(){}}),timeout:5}),/too long/);assert.equal(terminated,2);
 await assert.rejects(readAppleCalendar({...file,name:'private.icbu'},{workerFactory:factory}),/\.ics/);assert.equal(terminated,2);
});

test('an exception moved into the upcoming window is retained even when its original date is outside it',()=>{
 const result=parseCalendar(calendar(event('future','DTSTART:20270120T180000Z\r\nDTEND:20270120T190000Z\r\nRRULE:FREQ=DAILY;COUNT=2\r\nSUMMARY:Future')+'\r\n'+event('future','RECURRENCE-ID:20270120T180000Z\r\nDTSTART:20261205T180000Z\r\nDTEND:20261205T190000Z\r\nSUMMARY:Moved sooner')),now);
 assert.equal(result.items.length,1);assert.equal(result.items[0].title,'Moved sooner');
});
