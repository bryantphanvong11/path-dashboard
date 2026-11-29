import {createTourWheel,nextTourStop} from '../public/city-tour.mjs';
import * as THREE from 'three';
import {SVGRenderer} from 'three/addons/renderers/SVGRenderer.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

let sceneSerial=0;
// All scenery is procedural. Decorative traffic never represents real activity.
export const HOME_CAMERA={position:[0,70,112],target:[0,0,-4]};
export const CAMPUS_CAMERA={position:[0,49,69],target:[0,1,0]};
export function mountCity({canvas,model,selection,onSelect,animate=false,cameraState,focusId,tourMode=true,onTourStep=()=>false}) {
 let renderer,software=false;
 try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});}
 catch{software=true;renderer=new SVGRenderer();renderer.setQuality('low');const svg=renderer.domElement;svg.id='city-canvas';svg.setAttribute('tabindex','0');svg.setAttribute('aria-label',canvas.getAttribute('aria-label'));canvas.replaceWith(svg);canvas=svg;}
 canvas.dataset.sceneInstance=String(++sceneSerial);
 const dark=document.documentElement.dataset.theme==='dark';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let moving=animate&&!reduced.matches,visible=true,disposed=false,dirty=true,frame=0,last=0,flight=null;
 const palette=dark?{sea:'#071b2c',land:'#315f57',sand:'#a4b7a5',rock:'#3c6272',pave:'#b0c5c2',road:'#142d40',grass:'#4c8770',trunk:'#75634e',leaf:'#1c704f',window:'#346c8b',facade:'#b7cdd8'}:{sea:'#9bbbd1',land:'#527d6d',sand:'#c8d3b6',rock:'#476d81',pave:'#dbe4e3',road:'#314c60',grass:'#6b9674',trunk:'#70563b',leaf:'#1f6648',window:'#275d7d',facade:'#f0f5fc'};
 renderer.setPixelRatio?.(Math.min(globalThis.devicePixelRatio||1,2));
 renderer.setClearColor(palette.sea);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=dark?1.05:1.05;
 const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(palette.sea,.0028);
 const camera=new THREE.PerspectiveCamera(39,1,.1,420);camera.position.fromArray(HOME_CAMERA.position);
 const controls=new OrbitControls(camera,canvas);controls.target.fromArray(HOME_CAMERA.target);controls.enableDamping=true;controls.dampingFactor=.09;controls.minDistance=14;controls.maxDistance=210;controls.minPolarAngle=.15;controls.maxPolarAngle=Math.PI*.45;controls.maxTargetRadius=105;controls.listenToKeyEvents(canvas);
 // Ambient motion never rotates the map: chronological order stays predictable on home view.
 controls.autoRotate=false;controls.enableZoom=!tourMode;controls.enableRotate=!tourMode;controls.enablePan=!tourMode;if(tourMode)controls.stopListenToKeyEvents();
 if(cameraState){camera.position.fromArray(cameraState.position);controls.target.fromArray(cameraState.target);}
 controls.update();
 scene.add(new THREE.HemisphereLight(dark?'#d0e4ff':'#eefaff',dark?'#3c514d':'#969b7c',dark?1.8:2));
 const sun=new THREE.DirectionalLight(dark?'#d1e2ff':'#fff0d6',dark?1.5:1.7);sun.position.set(-30,65,35);scene.add(sun);
 const fill=new THREE.DirectionalLight('#a1ccd9',1.2);fill.position.set(30,20,-25);scene.add(fill);
 // SVG uses a different lighting model; keep neutral surfaces from clipping to white.
 if(software){sun.intensity=.85;fill.intensity=.25;scene.add(new THREE.AmbientLight(dark?'#6c7f92':'#89949d',.7));}
 const geometries=new Set(),materials=new Set(),pickables=[],labels=[],dynamic=[],mats=new Map();
 function geometry(g){geometries.add(g);return g;}
 const cube=geometry(new THREE.BoxGeometry(1,1,1)),cylinder=geometry(new THREE.CylinderGeometry(1,1,1,software?8:14)),sphere=geometry(new THREE.IcosahedronGeometry(1,software?0:1));
 const labelsLayer=document.createElement('div');labelsLayer.className='city-projected-labels';labelsLayer.setAttribute('aria-hidden','true');canvas.parentElement.append(labelsLayer);
 function material(color,unlit=false){const key=color+unlit;if(!mats.has(key)){const m=unlit?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:.82,metalness:.05});mats.set(key,m);materials.add(m);}return mats.get(key);}
 function mesh(g,x,y,z,w,h,d,color,parent=scene){const m=new THREE.Mesh(g,material(color));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;}
 const box=(x,y,z,w,h,d,color,parent=scene)=>mesh(cube,x,y,z,w,h,d,color,parent);
 const drum=(x,y,z,r,h,color,parent=scene)=>mesh(cylinder,x,y,z,r,h,r,color,parent);
 function pick(m,id){m.userData.buildingId=id;pickables.push(m);return m;}
 function label(text,x,y,z,{day=false,priority=2,id}={}){const el=document.createElement('span');el.textContent=text;if(day)el.className='city-map-day';labelsLayer.append(el);labels.push({element:el,position:new THREE.Vector3(x,y,z),priority,id});}
 function land(x,z,w,d){
  if(software){
   // Subdivided tops avoid painter-order artifacts in the SVG fallback.
   const g=geometry(new THREE.BoxGeometry(w,1.8,d,Math.ceil(w/5),1,Math.ceil(d/5)));
   const m=new THREE.Mesh(g,material(palette.land));m.position.set(x,-.9,z);m.renderOrder=-5;scene.add(m);
  }else{
   const shape=new THREE.Shape(),a=w/2,b=d/2,r=3;
   shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);shape.lineTo(-a+r,b);shape.quadraticCurveTo(-a,b,-a,b-r);shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);
   for(const [scale,y,depth,color] of [[1.045,-.7,1.5,palette.rock],[1.02,-.18,.55,palette.sand],[1,0,.2,palette.land]]){
    const g=geometry(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:5}));g.rotateX(Math.PI/2);
    const m=new THREE.Mesh(g,material(color));m.position.set(x,y,z);m.scale.set(scale,1,scale);scene.add(m);
   }
  }
 }
 function path(x,z,w,d){box(x,.07,z,w,.13,d,palette.pave);}
 function tree(x,z,scale=1){
  drum(x,.65*scale,z,.11*scale,1.2*scale,palette.trunk);
  const crown=mesh(sphere,x,1.6*scale,z,.72*scale,1.05*scale,.72*scale,palette.leaf);
  if(!software){mesh(sphere,x+.28*scale,1.4*scale,z-.25*scale,.55*scale,.7*scale,.55*scale,palette.grass);}
  return crown;
 }
 function bench(x,z,rotation=0){const group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=rotation;scene.add(group);box(0,.42,0,1.35,.12,.48,'#a69a81',group);box(0,.72,-.2,1.35,.45,.08,'#a69a81',group);for(const dx of [-.48,.48])box(dx,.2,0,.1,.4,.35,palette.road,group);}
 function lamp(x,z){box(x,1.25,z,.08,2.5,.08,palette.road);const light=box(x,2.5,z,.4,.12,.4,dark?'#f6e2b5':'#e8eadb');if(dark)light.material=material('#f6e2b5',true);}
 function roadSegment(x1,z1,x2,z2,width=2.8,color=palette.road,y=.08){const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz);const m=box((x1+x2)/2,y,(z1+z2)/2,width,.14,len,color);m.rotation.y=Math.atan2(dx,dz);return m;}
 function bridge(x1,z1,x2,z2){
  const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),angle=Math.atan2(dx,dz),group=new THREE.Group();group.position.set((x1+x2)/2,.18,(z1+z2)/2);group.rotation.y=angle;scene.add(group);
  box(0,0,0,2.5,.3,len,palette.pave,group);
  for(const edge of [-1.2,1.2]){box(edge,.7,0,.08,.09,len,palette.road,group);for(let t=-len/2;t<len/2;t+=3)box(edge,.35,t,.08,.7,.08,palette.road,group);}
  if(!software)for(let t=-len/2+2;t<len/2;t+=6)box(0,-1.6,t,.65,3.3,1,palette.rock,group);
 }
 // Coastline, lawns, a four-sided road loop and a pedestrian promenade.
 if(!software){const sea=geometry(new THREE.PlaneGeometry(210,210));sea.rotateX(-Math.PI/2);const water=new THREE.Mesh(sea,material(palette.sea,true));water.position.y=-2.5;scene.add(water);}
 land(0,0,59,49);land(0,-53,26,20);bridge(0,-24,0,-43);
 for(const b of model.buildings.filter(b=>b.island)){land(b.x,b.z,16,18);bridge(Math.sign(b.x)*29,Math.max(-19,Math.min(19,b.z)),b.x-Math.sign(b.x)*8,b.z);}
 // Water ripples are bounded geometry, with no animated shaders or reflections.
 if(!software)for(let i=0;i<20;i++){const x=((i*43)%155)-77,z=((i*29)%137)-70;if(Math.abs(x)<32&&z>-65&&z<29)continue;box(x,-2.35,z,2+(i%3),.025,.08,dark?'#2b495e':'#d9edf0');}
 for(const [x1,z1,x2,z2] of [[-24,8,24,8],[24,8,24,-18],[24,-18,-24,-18],[-24,-18,-24,8]])roadSegment(x1,z1,x2,z2);
 path(0,20.3,52,1.9);path(0,1.6,46,1.5);path(0,-3,1.8,33);path(-16,3,1.6,8);path(16,3,1.6,8);
 for(let x=-22;x<=22;x+=4){box(x,.17,8,1,.02,.09,'#ecebdc');box(x,.17,-18,1,.02,.09,'#ecebdc');}
 for(let i=0;i<5;i++){box(-8+i*.35,.18,8, .18,.02,2.6,'#e5e8de');box(9+i*.35,.18,-18,.18,.02,2.6,'#e5e8de');}
 for(let x=-25;x<=25;x+=software?10:5){tree(x,23,.85+(Math.abs(x)%3)*.1);tree(x,-22,.9);if(!software)lamp(x,20.7);}
 for(const x of [-27,27])for(let z=-17;z<=16;z+=software?11:5.5)tree(x,z,1.1);
 for(const x of [-21,-10,10,21]){bench(x,21.5);if(!software){lamp(x,6);tree(x,4.5,.8);}}
 // Small campus details: bike racks, a court, planting beds and a café terrace.
 path(-15,-9,11,10);path(16,-7,11,10);path(0,-12,9,7);
 if(!software){
  box(-16,.12,-14,8,.15,1.2,palette.grass);for(const x of [-19,-16,-13])tree(x,-14,.7);
  box(16,.12,-14,8,.15,1.4,palette.grass);for(const x of [13,16,19])tree(x,-14,.7);
  for(let i=0;i<4;i++){const hoop=new THREE.Mesh(geometry(new THREE.TorusGeometry(.35,.04,4,12)),material(palette.road));hoop.position.set(-22+i*.75,.4,-10);scene.add(hoop);}
  for(const x of [-8,8]){drum(x,.65,0,.7,.08,'#d7c8aa');drum(x,.3,0,.06,.65,palette.road);bench(x,1.2);}
  box(0,.14,22.4,5,.08,.9,palette.grass);
 }
 const rows=[];
 for(const b of model.buildings){
  const {x,z,width:w,depth:d,height:h}=b;
  if(b.kind==='reflection'){
   drum(x,.1,z,3.1,.16,palette.pave);drum(x,.28,z,1.65,.3,palette.facade);drum(x,.45,z,1.4,.08,palette.sea);drum(x,.9,z,.18,1.1,palette.facade);
   for(const dx of [-3.5,3.5]){tree(x+dx,z-1,.8);bench(x+dx,z+1,dx<0?Math.PI/2:-Math.PI/2);}
   pick(drum(x,.6,z,1.6,.8,palette.sea),b.id);
   label('Reflection garden',x,2.3,z,{priority:1,id:b.id});continue;
  }
  if(b.kind==='goals'){
   const ring=geometry(new THREE.CylinderGeometry(2.5,2.9,.4,software?10:24));mesh(ring,x,.3,z,1,1,1,palette.pave);
   pick(drum(x,1.35,z,2.2,2,palette.facade),b.id);drum(x,2.5,z,2.4,.22,b.color);
   const cap=mesh(sphere,x,2.65,z,1.7,.8,1.7,palette.window);pick(cap,b.id);
   label(b.label,x,4.3,z,{priority:1,id:b.id});continue;
  }
  const base=box(x,.2,z,w+1,.4,d+1,palette.pave);pick(base,b.id);
  const body=box(x,h/2+.4,z,w,h,d,b.active?palette.facade:dark?'#657f96':'#9eafc3');pick(body,b.id);
  box(x,h+.48,z,w+.25,.18,d+.25,b.color);
  // Windows, structural mullions and entrance distinguish towers from raw bars.
  for(let row=0;row<Math.max(1,Math.floor((h-.25)/.9));row++)for(let col=0;col<3;col++){
   const lit=dark&&b.active&&(row+col+model.seed)%4!==0;
   rows.push({x:x+(col-1)*w*.25,y:1+row*.85,z:z+d/2+.02,side:false,color:lit?'#f0dcaf':palette.window});
   if(!software)rows.push({x:x+w/2+.02,y:1+row*.85,z:z+(col-1)*d*.25,side:true,color:lit?'#d0d8ba':palette.window});
  }
  box(x,.95,z+d/2+.04,.6,1.1,.08,palette.window);
  if(!software){box(x,1.6,z+d/2+.3,1.2,.12,.8,palette.facade);box(x,.14,z+d/2+.7,1.6,.15,.8,palette.pave);box(x+.7,h+.7,z-.5,.75,.4,.75,palette.road);}
  if(b.kind==='study'){
   box(x-3,1.65,z+1,3,2.5,4,palette.facade);box(x-3,2.95,z+1,3.25,.16,4.25,b.color);
   box(x,h+1,z,w*.72,.95,d*.7,palette.facade);box(x,h+1.65,z,.09,.7,.09,palette.road);
  }
  if(b.kind==='agenda'){
   box(x+3,1.4,z,3,2,4,palette.facade);box(x+3,2.5,z,3.3,.2,4.3,b.color);
   // Clock face on the campus calendar hall.
   const clock=new THREE.Mesh(geometry(new THREE.CircleGeometry(.5,16)),material('#f5f0df'));clock.position.set(x,3.15,z+d/2+.03);scene.add(clock);box(x,3.25,z+d/2+.06,.05,.3,.02,palette.road);box(x+.13,3.15,z+d/2+.06,.3,.05,.02,palette.road);
  }
  if(b.kind==='github'){
   path(x,z+2,20,11);box(x-4,1.65,z+1,5,2.5,5,palette.facade);box(x+4,1.9,z,5,3,4,palette.facade);
   for(const dx of [-9,9])for(const dz of [-6,6])tree(x+dx,z+dz,.9);
   if(!software){box(x+4,3.6,z,4,.1,3,'#527b9c');box(x-4,3,z+1,4,.1,3,'#527b9c');}
  }
  if(b.island){
   path(x,z+4.8,12,1.6);for(const dx of [-5.8,5.8])for(const dz of [-6.5,5.7])tree(x+dx,z+dz,.8);
   bench(x-5,z+1,Math.PI/2);
   if(b.stage==='Ideas'){for(const dx of [-1,1])box(x+dx*2.5,2.1,z,.1,4.1,.1,palette.road);box(x,4.1,z,5.2,.1,.1,palette.road);}
   if(b.stage==='Building'){box(x+3,h/2+1.5,z,.12,h+3,.12,'#bda46e');box(x+1,h+3,z,6,.12,.12,'#bda46e');box(x-1.5,h+2,z,.04,2,.04,palette.road);}
   if(b.stage==='Shipped'){box(x,h+1.3,z,.08,1.8,.08,palette.road);box(x+.45,h+1.7,z,.9,.5,.05,b.color);}
   const beaconX=x+5,beaconZ=z-5;
   box(beaconX,2,beaconZ,.1,4,.1,palette.road);const marker=mesh(sphere,beaconX,4.3,beaconZ,.5,.65,.5,b.beaconColor);pick(marker,b.id);
   label(b.stage,beaconX,5.6,beaconZ,{priority:2,id:b.id});
  }
  label(b.kind==='day'?`${b.label} ${b.dayNumber}`:b.label,x,h+(b.kind==='study'?2.4:1.35),z,{day:b.kind==='day',priority:b.kind==='day'?0:1,id:b.id});
 }
 const pane=geometry(new THREE.PlaneGeometry(.45,.42));
 if(software){for(const p of rows.filter((_,i)=>i%2===0)){const m=new THREE.Mesh(pane,material(p.color,true));m.position.set(p.x,p.y,p.z);scene.add(m);}}
 else{const windowsMaterial=new THREE.MeshBasicMaterial();materials.add(windowsMaterial);const windows=new THREE.InstancedMesh(pane,windowsMaterial,rows.length),dummy=new THREE.Object3D();rows.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.side?Math.PI/2:0,0);dummy.updateMatrix();windows.setMatrixAt(i,dummy.matrix);windows.setColorAt(i,new THREE.Color(p.color));});scene.add(windows);}
 // Miniature cars follow the road; trees, lamps and details stay static.
 const road=[[-24,8],[24,8],[24,-18],[-24,-18]],walkway=[[-22,20],[22,20],[22,3],[-22,3]];
 function route(points,distance){const lengths=points.map((p,i)=>Math.hypot(points[(i+1)%points.length][0]-p[0],points[(i+1)%points.length][1]-p[1])),total=lengths.reduce((a,b)=>a+b,0);let t=((distance%total)+total)%total;for(let i=0;i<points.length;i++){if(t<=lengths[i]){const p=points[i],next=points[(i+1)%points.length],ratio=t/lengths[i];return {x:p[0]+(next[0]-p[0])*ratio,z:p[1]+(next[1]-p[1])*ratio,angle:Math.atan2(next[0]-p[0],next[1]-p[1])};}t-=lengths[i];}return {x:0,z:0,angle:0};}
 for(let i=0;i<(software?2:6);i++){
  const car=new THREE.Group();scene.add(car);box(0,.35,0,.7,.38,1.35,['#d6ddd7','#62849c','#a88c78'][i%3],car);box(0,.66,-.1,.6,.3,.65,palette.window,car);
  if(!software)for(const x of [-.36,.36])for(const z of [-.42,.42])box(x,.18,z,.12,.22,.3,palette.road,car);
  dynamic.push({group:car,path:road,distance:i*22,speed:3.1});
 }
 function person(x,z,color,messenger=false){
  const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);const head=mesh(sphere,0,1.12,0,.17,.19,.17,'#b6977a',g);const torso=box(0,.73,0,.3,.5,.22,color,g);
  const left=box(-.09,.3,0,.09,.42,.12,palette.road,g),right=box(.09,.3,0,.09,.42,.12,palette.road,g);
  if(messenger){pick(head,'messenger');pick(torso,'messenger');box(.23,.8,.03,.2,.24,.12,'#e6d0a1',g);label('Mail messenger',x,2.5,z,{priority:0,id:'messenger'});}
  return {group:g,left,right};
 }
 for(let i=0;i<(software?3:12);i++){const p=person(0,0,['#7088ae','#9c7c79','#718b74'][i%3]);dynamic.push({...p,path:walkway,distance:i*9,speed:.65});}
 if(model.mailNotice){const courier=person(-7,20,'#4e83b9',true);courier.group.rotation.y=Math.PI/4;}
 // Batch static repeated shapes on GPUs; avoids hundreds of separate draw calls.
 if(!software){
  const bins=new Map();scene.updateMatrixWorld(true);
  for(const obj of [...scene.children]){
   if(!obj.isMesh||obj.isInstancedMesh||obj.userData.buildingId||![cube,cylinder,sphere].includes(obj.geometry))continue;
   const key=obj.geometry.uuid+obj.material.uuid;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(obj);
  }
  for(const group of bins.values())if(group.length>1){const batched=new THREE.InstancedMesh(group[0].geometry,group[0].material,group.length);group.forEach((m,i)=>{batched.setMatrixAt(i,m.matrixWorld);scene.remove(m);});scene.add(batched);}
 }
 const selected=model.buildings.find(b=>b.id===selection)||model.buildings[0];
 const halo=new THREE.Mesh(geometry(new THREE.TorusGeometry(1,.045,4,40)),material(dark?'#68f0de':'#064e62',true));halo.rotation.x=Math.PI/2;halo.position.set(selected.x,.52,selected.z);halo.scale.setScalar(Math.max(selected.width,selected.depth)*.65);scene.add(halo);
 function setSelection(id){const b=model.buildings.find(b=>b.id===id);if(!b)return;selection=id;for(const label of labels)label.element.classList.toggle('is-selected',label.id===id);halo.position.set(b.x,.52,b.z);halo.scale.setScalar(Math.max(b.width,b.depth)*.65);dirty=true;}
 const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),pointers=new Set();let down=null,multi=false;
 function pointerDown(e){flight=null;pointers.add(e.pointerId);if(pointers.size>1)multi=true;down={x:e.clientX,y:e.clientY};}
 function pointerUp(e){pointers.delete(e.pointerId);if(down&&tourMode&&!multi&&e.pointerType==='touch'&&Math.abs(e.clientY-down.y)>55&&Math.abs(e.clientY-down.y)>Math.abs(e.clientX-down.x)){onTourStep(e.clientY<down.y?1:-1);down=null;return;}if(!down||multi||Math.hypot(e.clientX-down.x,e.clientY-down.y)>7){down=null;if(!pointers.size)multi=false;return;}const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(pickables,false)[0];down=null;if(hit)onSelect(hit.object.userData.buildingId);}
 function cancel(e){pointers.delete(e.pointerId);down=null;if(!pointers.size)multi=false;}
 canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',cancel);
 const fallback=document.querySelector('#city-fallback');
 function lost(e){e.preventDefault();if(fallback)fallback.hidden=false;}
 canvas.addEventListener('webglcontextlost',lost);
 function change(){dirty=true;}controls.addEventListener('change',change);
 function motionChange(){moving=animate&&!reduced.matches;dirty=true;}reduced.addEventListener('change',motionChange);
 function fly(position,target){if(reduced.matches){camera.position.fromArray(position);controls.target.fromArray(target);controls.update();}else flight={from:camera.position.clone(),targetFrom:controls.target.clone(),to:new THREE.Vector3(...position),targetTo:new THREE.Vector3(...target),start:null};dirty=true;}
 function focus(id){if(id==='campus')return fly(CAMPUS_CAMERA.position,CAMPUS_CAMERA.target);if(id==='messenger')return fly([-7,7,29],[-7,.9,20]);const b=model.buildings.find(v=>v.id===id);if(b)fly([b.x+9,b.height+16,b.z+23],[b.x,Math.min(5,b.height/2),b.z]);}
 if(focusId)focus(focusId);
 let lastWidth=0,lastHeight=0,lastReserved=-1;
 function resize(){const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;const reserved=rect.width>850?155:0,lift=rect.width<=720?rect.height*.18:0,framing=reserved+','+lift;
 if(rect.width===lastWidth&&rect.height===lastHeight&&framing===lastReserved)return;
 camera.aspect=rect.width/rect.height;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(39/2))*Math.max(1,1.5/camera.aspect)));camera.clearViewOffset();if(reserved||lift)camera.setViewOffset(rect.width,rect.height,reserved,lift,rect.width,rect.height);camera.updateProjectionMatrix();
 if(rect.width!==lastWidth||rect.height!==lastHeight)renderer.setSize(rect.width,rect.height,false);
 lastWidth=rect.width;lastHeight=rect.height;lastReserved=framing;dirty=true;}
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 const wheel=createTourWheel();
 function tourWheel(event){if(!tourMode||event.ctrlKey||!event.deltaY)return;const direction=Math.sign(event.deltaY);if(!nextTourStop(model,selection,direction)){wheel.reset();return;}event.preventDefault();const step=wheel.feed(event.deltaY,event.deltaMode);if(step)onTourStep(step);}
 function tourKey(event){if(!tourMode)return;const direction=({ArrowRight:1,ArrowDown:1,PageDown:1,ArrowLeft:-1,ArrowUp:-1,PageUp:-1})[event.key];if(direction&&nextTourStop(model,selection,direction)){event.preventDefault();wheel.reset();onTourStep(direction);}}
 canvas.addEventListener('wheel',tourWheel,{passive:false});canvas.addEventListener('keydown',tourKey);
 function setTourMode(next){if(tourMode===next)return;tourMode=next;wheel.reset();controls.enableZoom=!next;controls.enableRotate=!next;controls.enablePan=!next;if(next)controls.stopListenToKeyEvents();else controls.listenToKeyEvents(canvas);}
 function setMotion(next){animate=next;motionChange();}
 const visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;dirty=true;});visibility.observe(canvas);
 // Hide colliding labels; daily labels and the selected landmark get first choice.
 function projectLabels(){const rect=canvas.getBoundingClientRect(),occupied=[];for(const l of [...labels].sort((a,b)=>(a.id===selection?-1:a.priority)-(b.id===selection?-1:b.priority))){const point=l.position.clone().project(camera),x=(point.x+1)*rect.width/2,y=(-point.y+1)*rect.height/2,w=Math.min(150,l.element.textContent.length*6+14),h=24;const bounds={x:x-w/2,y:y-h/2,w,h};const hidden=point.z< -1||point.z>1||x<0||x>rect.width||y<0||y>rect.height||occupied.some(b=>bounds.x<b.x+b.w+3&&bounds.x+bounds.w+3>b.x&&bounds.y<b.y+b.h+3&&bounds.y+bounds.h+3>b.y);l.element.hidden=hidden;if(!hidden){l.element.style.left=x+'px';l.element.style.top=y+'px';occupied.push(bounds);}}}
 function draw(time){
  if(disposed)return;frame=requestAnimationFrame(draw);if(!visible||document.hidden||time-last<(software?125:33))return;
  const delta=Math.min(.08,(time-last)/1000);last=time;
  if(flight){flight.start??=time;const t=Math.min(1,(time-flight.start)/850),ease=t*t*(3-2*t);camera.position.lerpVectors(flight.from,flight.to,ease);controls.target.lerpVectors(flight.targetFrom,flight.targetTo,ease);if(t===1)flight=null;dirty=true;}
  controls.update(delta);
  for(const p of dynamic){if(moving)p.distance+=delta*p.speed;const at=route(p.path,p.distance);p.group.position.set(at.x,0,at.z);p.group.rotation.y=at.angle;if(p.left){const step=moving?Math.sin(p.distance*8)*.35:0;p.left.rotation.x=step;p.right.rotation.x=-step;}}
  if(moving)dirty=true;if(dirty){renderer.render(scene,camera);projectLabels();dirty=false;}
 }
 frame=requestAnimationFrame(draw);
 return {cameraState:()=>({position:camera.position.toArray(),target:controls.target.toArray()}),reset(){fly(HOME_CAMERA.position,HOME_CAMERA.target);},focus,setSelection,setTourMode,setMotion,resize,
  dispose(){disposed=true;cancelAnimationFrame(frame);observer.disconnect();visibility.disconnect();reduced.removeEventListener('change',motionChange);controls.dispose();canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('wheel',tourWheel);canvas.removeEventListener('keydown',tourKey);for(const g of geometries)g.dispose();for(const m of materials)m.dispose();labelsLayer.remove();renderer.dispose?.();renderer.forceContextLoss?.();}
 };
}
