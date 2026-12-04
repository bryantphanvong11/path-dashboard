// The page is the timeline. There is no wheel interception, gesture lock, or queued flight.
export function chapterProgress(anchors,probe){
 if(!anchors.length||!Number.isFinite(probe))return 0;
 if(probe<=anchors[0])return 0;
 for(let i=0;i<anchors.length-1;i++)if(probe<anchors[i+1])return i+Math.max(0,Math.min(1,(probe-anchors[i])/Math.max(1,anchors[i+1]-anchors[i])));
 return anchors.length-1;
}
export function journeyPose(buildings,stop){
 const b=buildings.find(b=>b.id===stop);
 if(!b)return {position:[0,49,69],target:[0,1,0]};
 const distance=b.kind==='day'?18:b.kind==='project'?25:24;
 return {position:[b.x+distance*.42,b.height+distance*.72,b.z+distance],target:[b.x,Math.min(6,b.height*.45),b.z]};
}
export function blendJourneyPose(buildings,stops,progress){
 const p=Math.max(0,Math.min(stops.length-1,Number.isFinite(progress)?progress:0)),i=Math.floor(p),a=journeyPose(buildings,stops[i]),b=journeyPose(buildings,stops[Math.min(i+1,stops.length-1)]),t=p-i;
 // A small ease within each section; reversing scroll reverses the same curve immediately.
 const u=t*t*(3-2*t),mix=(a,b)=>a.map((v,i)=>v+(b[i]-v)*u);
 return {position:mix(a.position,b.position),target:mix(a.target,b.target),index:Math.round(p)};
}
export function citySceneKey(model,theme='light'){
 return JSON.stringify([theme,model.seed,Boolean(model.mailNotice),model.buildings.map(b=>[b.id,b.x,b.z,b.width,b.depth,b.height,b.color,b.beaconColor,b.active,b.stage])]);
}

// Choose a chapter from the place the user is exploring, rather than restarting the tour.
export function nearestJourneyChapter(chapters,target){
 let nearest=0,distance=Infinity;
 chapters.forEach((b,i)=>{const d=(b.x-target[0])**2+(b.z-target[2])**2;if(d<distance){distance=d;nearest=i;}});
 return nearest;
}
