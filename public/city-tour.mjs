// Deterministic, bounded stops: the same order for wheel, keyboard, and buttons.
export function cityTourStops(model){
 const byId=new Map(model.buildings.map(b=>[b.id,b]));
 return ['study',...model.buildings.filter(b=>b.kind==='day').map(b=>b.id),'goals','agenda','reflection','github',...model.allProjects.map(p=>p.id)].map(id=>byId.get(id)||model.allProjects.find(p=>p.id===id)).filter(Boolean);
}
export function nextTourStop(model,selected,direction){
 const stops=cityTourStops(model),index=Math.max(0,stops.findIndex(s=>s.id===selected)),next=index+Math.sign(direction);
 return next>=0&&next<stops.length&&next!==index?stops[next].id:null;
}
// Trackpad momentum must not skip through a dozen landmarks from one gesture.
export function createTourWheel({now=()=>performance.now(),threshold=70,quiet=180,cooldown=850}={}){
 let sum=0,last=-Infinity,lockedUntil=0;
 return {reset(){sum=0;last=-Infinity;lockedUntil=0;},feed(delta,mode=0){
  const time=now(),value=delta*(mode===1?16:mode===2?500:1);
  if(!Number.isFinite(value)||!value)return 0;
  if(time<lockedUntil){last=time;return 0;}
  // Require momentum to settle before accepting a second step.
  if(time-last<quiet&&lockedUntil>0){last=time;return 0;}
  if(time-last>quiet||Math.sign(value)!==Math.sign(sum))sum=0;
  last=time;sum+=value;
  if(Math.abs(sum)<threshold)return 0;
  const step=Math.sign(sum);sum=0;lockedUntil=time+cooldown;return step;
 }};
}
// Only scene-affecting data belongs here; selection and README text must not recreate a renderer.
export function citySceneKey(model,theme='light'){
 return JSON.stringify([theme,model.seed,Boolean(model.mailNotice),model.buildings.map(b=>[b.id,b.x,b.z,b.width,b.depth,b.height,b.color,b.beaconColor,b.active,b.stage])]);
}
