import ICAL from 'ical.js';

// Runs in a disposable worker in the browser; never uploads calendar bytes.
export function parseCalendar(text, now=new Date()) {
 if(typeof text!=='string'||new TextEncoder().encode(text).length>1000000)throw Error('Choose an .ics file smaller than 1 MB.');
 let root;try{root=new ICAL.Component(ICAL.parse(text.replace(/^\uFEFF/,'')));}catch{throw Error('This is not a valid .ics calendar. Export one calendar from Apple Calendar.');}
 if(root.name!=='vcalendar')throw Error('Choose a calendar exported as an .ics file.');
 const components=root.getAllSubcomponents('vevent');
 if(components.length>2000)throw Error('This calendar has too many events. Export a smaller calendar (up to 2,000 records).');
 const until=new Date(now);until.setDate(until.getDate()+30);
 const items=[],seen=new Set();let steps=0,skipped=0,partial=false;
 function add(event,start,end,occurrence){
  if(event.component.getFirstPropertyValue('status')?.toUpperCase()==='CANCELLED')return;
  for(const name of ['dtstart','dtend','recurrence-id']){const p=event.component.getFirstProperty(name);const zone=p?.getParameter('tzid');if(zone&&!root.getTimeZoneByID(zone))throw Error('Missing timezone definition.');}
  const from=start.toJSDate(),to=end.toJSDate();
  if(!Number.isFinite(+from)||!Number.isFinite(+to))throw Error('Invalid date.');
  if(from>=until||(to>from?to<=now:from<now))return;
  const id=String(event.uid||'event')+':'+occurrence;
  if(seen.has(id))return;seen.add(id);
  items.push({id:'apple:'+id,title:String(event.summary||'Untitled event').slice(0,500),date:start.isDate?start.toString():null,start:start.isDate?start.toString()+'T00:00:00':from.toISOString(),end:end.isDate?end.toString()+'T00:00:00':to.toISOString(),allDay:start.isDate,url:null,source:'Apple Calendar'});
 }
 for(const comp of components){
  try{
   // Use explicit same-UID exceptions; ICAL's implicit default relates unrelated records too.
   const uid=comp.getFirstPropertyValue('uid');
   if(comp.getFirstPropertyValue('status')?.toUpperCase()==='CANCELLED')continue;
   const event=new ICAL.Event(comp,{exceptions:comp.hasProperty('recurrence-id')?[]:components.filter(c=>c.hasProperty('recurrence-id')&&c.getFirstPropertyValue('uid')===uid),strictExceptions:true});
   if(!event.startDate||!uid)throw Error('Missing event identity or start date.');
   if(comp.hasProperty('recurrence-id')){add(event,event.startDate,event.endDate,event.recurrenceId.toString());continue;}
   if(comp.getAllProperties('rrule').some(p=>!['DAILY','WEEKLY','MONTHLY','YEARLY'].includes(p.getFirstValue().freq))){skipped++;continue;}
   if(!event.isRecurring()){add(event,event.startDate,event.endDate,event.startDate.toString());continue;}
   const iterator=event.iterator();let next;
   while((next=iterator.next())){
    if(++steps>20000){partial=true;break;}
    if(next.toJSDate()>=until)break;
    const detail=event.getOccurrenceDetails(next);add(detail.item,detail.startDate,detail.endDate,next.toString());
   }
  }catch{skipped++;}
  if(steps>20000)break;
 }
 items.sort((a,b)=>new Date(a.start)-new Date(b.start));
 return {items:items.slice(0,200),partial:partial||items.length>200||skipped>0,skipped};
}
