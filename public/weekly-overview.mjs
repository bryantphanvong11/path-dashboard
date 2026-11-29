export const localDay = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;

export function weekBounds(now = new Date()) {
  const start = new Date(now); start.setHours(0,0,0,0);
  start.setDate(start.getDate()-((start.getDay()+6)%7));
  const end = new Date(start); end.setDate(end.getDate()+7);
  return {start,end};
}

export function summarizeWeek(state, events = [], commits = [], now = new Date()) {
  const {start,end} = weekBounds(now);
  const within = value => {const date = new Date(value);return date >= start && date < end && date <= now;};
  const weekEvents = events.filter(e=>within(e.created_at));
  const weekCommits = commits.filter(c=>within(c.commit?.author?.date));
  const days = Array.from({length:7},(_,i)=>{
    const date=new Date(start);date.setDate(date.getDate()+i);const key=localDay(date);
    const sessions=state.sessions.filter(s=>s.date===key && key<=localDay(now));
    const tasks=state.tasks.filter(t=>t.date===key);
    return {key,date,today:key===localDay(now),future:key>localDay(now),tasks,sessions,
      seconds:sessions.reduce((n,s)=>n+(s.seconds??Math.round(s.minutes*60)),0),
      events:weekEvents.filter(e=>localDay(new Date(e.created_at))===key),
      commits:weekCommits.filter(c=>localDay(new Date(c.commit.author.date))===key)};
  });
  const tasks=days.flatMap(d=>d.tasks), seconds=days.reduce((n,d)=>n+d.seconds,0);
  const topics=new Map();for(const d of days)for(const s of d.sessions)topics.set(s.topic,(topics.get(s.topic)||0)+(s.seconds??Math.round(s.minutes*60)));
  return {start,end,days,seconds,tasks,done:tasks.filter(t=>t.done).length,
    studyDays:days.filter(d=>d.seconds>0).length,events:weekEvents,commits:weekCommits,
    topics:[...topics].sort((a,b)=>b[1]-a[1])};
}

// Original prompts, deliberately unattributed rather than invented quotations.
const prompts = [
  'Small sessions build the skills that big goals need.',
  'You do not need a perfect week. Give yourself one clear next step.',
  'Every problem you work through becomes part of how you think.',
  'Build something small. Notice what you learned. Come back tomorrow.',
  'Your future as an engineer grows one focused session at a time.',
  'Progress can be quiet. The work you put in still counts.',
  'Make room for curiosity. Let consistency do the rest.'
];
export function dailyPrompt(now = new Date()) {
  return prompts[Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000)%prompts.length];
}
