import * as THREE from 'three';
import {SVGRenderer} from 'three/addons/renderers/SVGRenderer.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

// Everything is generated locally: no models, textures, APIs, or tracking services.
export function mountCity({canvas,model,selection,onSelect,animate=false,cameraState,focusId}) {
  let renderer,software=false;
  try { renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'}); }
  catch {
    software=true;renderer=new SVGRenderer();renderer.setQuality('high');
    const svg=renderer.domElement;svg.id='city-canvas';svg.setAttribute('tabindex','0');svg.setAttribute('aria-label',canvas.getAttribute('aria-label'));
    canvas.replaceWith(svg);canvas=svg;
  }
  renderer.setPixelRatio?.(Math.min(devicePixelRatio||1,3));
  renderer.setClearColor('#111521');renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.45;
  const scene=new THREE.Scene();scene.fog=new THREE.FogExp2('#111521',.0035);
  const camera=new THREE.PerspectiveCamera(42,1,.1,500);camera.position.set(78,65,95);
  const controls=new OrbitControls(camera,canvas);controls.target.set(0,3,0);
  controls.enableDamping=true;controls.dampingFactor=.08;controls.minDistance=14;controls.maxDistance=230;
  controls.minPolarAngle=.2;controls.maxPolarAngle=Math.PI*.46;controls.maxTargetRadius=100;
  controls.autoRotate=animate;controls.autoRotateSpeed=.45;controls.listenToKeyEvents(canvas);
  if(cameraState){camera.position.fromArray(cameraState.position);controls.target.fromArray(cameraState.target);}
  if(focusId){const focused=model.buildings.find(b=>b.id===focusId);if(focused){controls.target.set(focused.x,Math.min(5,focused.height/2),focused.z);camera.position.set(focused.x+19,focused.height+17,focused.z+25);}}
  controls.update();
  scene.add(new THREE.HemisphereLight('#c8c4ff','#192d33',2.7));
  const sun=new THREE.DirectionalLight('#d8cdff',3.8);sun.position.set(-15,28,14);scene.add(sun);
  const rim=new THREE.DirectionalLight('#5ce1dc',2.3);rim.position.set(15,10,-18);scene.add(rim);
  const pickables=[],windows=[],textures=[],cars=[];
  const sharedBox=new THREE.BoxGeometry(1,1,1);
  const mats=new Map();
  function material(color,glow=false){const key=color+glow;if(!mats.has(key))mats.set(key,glow?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:.73,metalness:.15}));return mats.get(key);}
  function box(x,y,z,w,h,d,color,glow=false){const subdivide=software&&(w>12||d>12);const geometry=subdivide?new THREE.BoxGeometry(w,h,d,Math.max(1,Math.ceil(w/2)),1,Math.max(1,Math.ceil(d/2))):sharedBox;const mesh=new THREE.Mesh(geometry,material(color,glow));mesh.position.set(x,y,z);if(!subdivide)mesh.scale.set(w,h,d);if(software&&(w>12||d>12))mesh.renderOrder=y<0?-10:-5;scene.add(mesh);return mesh;}
  const labels=[],labelsLayer=document.createElement('div');labelsLayer.className='city-projected-labels';labelsLayer.setAttribute('aria-hidden','true');canvas.parentElement.append(labelsLayer);
  function label(text,x,y,z,color='#c9c7dc',size=4.2){
    const element=document.createElement('span');element.textContent=text;element.style.color=color;if(size<3)element.className='city-map-day';labelsLayer.append(element);labels.push({element,position:new THREE.Vector3(x,y,z)});
  }
  // Raised island and illuminated perimeter.
  box(0,-1.2,0,45,2,36,'#1c2438');box(0,-.12,0,44.5,.2,35.5,'#283347');
  for(const z of [-17.9,17.9])box(0,-.45,z,44.8,.08,.08,'#7664aa',true);
  for(const x of [-22.4,22.4])box(x,-.45,0,.08,.08,36,'#7664aa',true);
  // Streets form two boulevards between the day blocks and the project skyline.
  box(0,.04,7,44.4,.08,2.4,'#131c2b');box(0,.04,-7.5,44.4,.08,2,'#131c2b');
  box(-5.8,.05,-.1,2,.08,34.5,'#131c2b');box(5.8,.05,-.1,2,.08,34.5,'#131c2b');
  for(let x=-21;x<22;x+=2){box(x,.1,7,.75,.025,.06,'#a4a8b3');box(x,.1,-7.5,.75,.025,.06,'#a4a8b3');}
  for(let z=-16;z<17;z+=2){box(-5.8,.11,z,.06,.02,.75,'#8793ac');box(5.8,.11,z,.06,.02,.75,'#8793ac');}
  // Small planting beds give the empty foundations a sense of place.
  const trunkGeometry=new THREE.CylinderGeometry(.1,.13,.8,5),leafGeometry=new THREE.ConeGeometry(.65,1.8,7);
  function tree(x,z){const trunk=new THREE.Mesh(trunkGeometry,material('#4c4562'));trunk.position.set(x,.4,z);scene.add(trunk);const leaves=new THREE.Mesh(leafGeometry,material('#407873'));leaves.position.set(x,1.35,z);scene.add(leaves);}
  for(let i=0;i<13;i++){tree(-20.5, -15+i*2.5);tree(20.5,-15+i*2.5);}
  for(const x of [-3,0,3]){tree(x,3.4);box(x,.15,4.4,1.8,.25,.6,'#807282');}
  const colors={day:'#314a5e',study:'#574775',github:'#2b656a',project:'#4e5070',reflection:'#9c8058'};
  for(const b of model.buildings){
    if(b.island){
      const foundation=box(b.x,-1.3,b.z,12,2,12,'#222e43');foundation.userData.buildingId=b.id;pickables.push(foundation);
      box(b.x,-.15,b.z,11.8,.25,11.8,'#34465a');
      for(const edge of [-5.9,5.9]){box(b.x,.02,b.z+edge,11.8,.07,.07,b.color,true);box(b.x+edge,.02,b.z,.07,.07,11.8,b.color,true);}
      for(const dx of [-4.4,4.4]){tree(b.x+dx,b.z+3.8);tree(b.x+dx,b.z-3.8);}
      box(b.x,.06,b.z+4.2,6,.07,1,'#1d2b3e');
      const points=[new THREE.Vector3(Math.sign(b.x)*22,.1,Math.max(-15,Math.min(15,b.z))),new THREE.Vector3(b.x-Math.sign(b.x)*6,.1,b.z)];
      const connection=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineDashedMaterial({color:b.color,dashSize:.5,gapSize:.7,transparent:true,opacity:.4}));connection.computeLineDistances();scene.add(connection);
    }
    box(b.x,.14,b.z,b.width+.65,.28,b.depth+.65,'#39465b');
    const height=b.height;
    const main=box(b.x,height/2+.3,b.z,b.width,height,b.depth,b.active?colors[b.kind]:'#303e50');
    main.userData.buildingId=b.id;pickables.push(main);
    box(b.x,height+.4,b.z,b.width+.12,.18,b.depth+.12,b.active?b.color:'#61708b');
    if(b.kind==='study'||b.kind==='github'){
      const top=box(b.x,height+.95,b.z,b.width*.68,1.1,b.depth*.68,colors[b.kind]);top.userData.buildingId=b.id;pickables.push(top);
      box(b.x,height+2,b.z,.13,1.6,.13,b.color,true);
      box(b.x,height+2.9,b.z,.25,.25,.25,b.color,true);
    }
    if(b.kind==='project'&&b.stage==='Ideas'){
      for(const dx of [-1,1])for(const dz of [-1,1])box(b.x+dx*1.65,2.1,b.z+dz*1.6,.1,4,.1,'#7c8ba3');
      box(b.x,4.1,b.z,3.5,.1,3.5,'#7c8ba3');
    }
    if(b.kind==='project'&&b.stage==='Building'){
      box(b.x+2,height+1.3,b.z,.09,3,.09,'#e2b974');box(b.x+.7,height+2.8,b.z,4.5,.08,.08,'#e2b974');
    }
    if(b.kind==='project'&&b.stage==='Shipped'){
      box(b.x,height+1,b.z,.08,1.3,.08,'#efc77b');box(b.x+.5,height+1.4,b.z,.9,.55,.04,'#efc77b',true);
    }
    if(b.island){
      const beaconX=b.x+4,beaconZ=b.z-4,beaconTop=height+5;
      box(beaconX,beaconTop/2,beaconZ,.13,beaconTop,.13,'#aab6d0');
      const geometry=b.stage==='Shipped'?new THREE.OctahedronGeometry(.7):b.stage==='Ideas'?new THREE.ConeGeometry(.65,1.2,5):new THREE.IcosahedronGeometry(.65,0);
      const marker=new THREE.Mesh(geometry,material(b.beaconColor,true));marker.position.set(beaconX,beaconTop,beaconZ);marker.userData.buildingId=b.id;pickables.push(marker);scene.add(marker);
      const crown=new THREE.Mesh(new THREE.TorusGeometry(1.05,.07,5,32),material(b.beaconColor,true));crown.rotation.x=Math.PI/2;crown.position.set(beaconX,beaconTop-.5,beaconZ);scene.add(crown);
      const beam=new THREE.Mesh(new THREE.CylinderGeometry(.07,.55,beaconTop,8,1,true),new THREE.MeshBasicMaterial({color:b.beaconColor,transparent:true,opacity:.08,depthWrite:false,side:THREE.DoubleSide}));beam.position.set(beaconX,beaconTop/2,beaconZ);scene.add(beam);
      label(b.value.toUpperCase(),beaconX,beaconTop+1,beaconZ,b.beaconColor,3.5);
    }
    const rows=Math.max(1,Math.floor(height/.75));
    for(let row=0;row<rows;row++)for(let col=0;col<3;col++){
      const lit=b.active&&((row*7+col*3+model.seed)%5!==0);
      windows.push({x:b.x+(col-1)*b.width*.24,y:.85+row*.72,z:b.z+b.depth/2+.015,color:lit?b.color:'#29384c'});
      windows.push({x:b.x+b.width/2+.015,y:.85+row*.72,z:b.z+(col-1)*b.depth*.24,side:true,color:lit?'#b3b8c7':'#29384c'});
    }
    label(b.kind==='day'?b.label:b.label.toUpperCase(),b.x,height+(b.kind==='study'||b.kind==='github'?3.7:1.1),b.z,b.active?b.color:'#b1b6c9',b.kind==='day'?2.8:5.3);
  }
  const paneGeometry=new THREE.PlaneGeometry(.28,.36);
  if(software){for(const w of windows){const pane=new THREE.Mesh(paneGeometry,material(w.color,true));pane.position.set(w.x,w.y,w.z);pane.rotation.y=w.side?Math.PI/2:0;scene.add(pane);}}
  else {
  const panes=new THREE.InstancedMesh(paneGeometry,new THREE.MeshBasicMaterial(),windows.length);
  const dummy=new THREE.Object3D();windows.forEach((w,i)=>{dummy.position.set(w.x,w.y,w.z);dummy.rotation.set(0,w.side?Math.PI/2:0,0);dummy.updateMatrix();panes.setMatrixAt(i,dummy.matrix);panes.setColorAt(i,new THREE.Color(w.color));});scene.add(panes);
  }
  // Reflection plaza, a circular landmark among the towers.
  const ring=new THREE.Mesh(new THREE.TorusGeometry(2.2,.065,6,48),material('#efc77b',true));ring.rotation.x=Math.PI/2;ring.position.set(0,.4,-1);scene.add(ring);
  const selected=model.buildings.find(b=>b.id===selection)||model.buildings[0];
  const halo=new THREE.Mesh(new THREE.TorusGeometry(Math.max(selected.width,selected.depth)*.75,.065,6,48),material(selected.color,true));halo.rotation.x=Math.PI/2;halo.position.set(selected.x,.35,selected.z);scene.add(halo);
  for(let i=0;i<6;i++){const car=box(-18+i*7,.27,i%2?7.55:6.5,.8,.35,.4,i%2?'#cdb8ff':'#7ce1d8',true);cars.push(car);}
  // Week-specific constellation, deterministic so refreshes do not reshuffle the scene.
  const stars=[];let random=model.seed;for(let i=0;i<130;i++){random=(Math.imul(random,1664525)+1013904223)>>>0;const x=random/4294967296;random=(Math.imul(random,1664525)+1013904223)>>>0;const z=random/4294967296;stars.push((x-.5)*240,25+(i%17)*3,(z-.5)*220);}
  const starGeometry=new THREE.BufferGeometry();starGeometry.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));scene.add(new THREE.Points(starGeometry,new THREE.PointsMaterial({color:'#a8a2ce',size:.09,transparent:true,opacity:.55})));
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();let down=null,multi=false;const pointers=new Set();
  function pointerDown(e){pointers.add(e.pointerId);if(pointers.size>1)multi=true;down={x:e.clientX,y:e.clientY};}
  function pointerUp(e){pointers.delete(e.pointerId);if(!down||multi||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6){if(!pointers.size)multi=false;return;}const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(pickables,false)[0];down=null;if(hit)onSelect(hit.object.userData.buildingId);}
  function cancel(e){pointers.delete(e.pointerId);down=null;if(!pointers.size)multi=false;}
  canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',cancel);
  const fallback=document.querySelector('#city-fallback');
  function lost(event){event.preventDefault();fallback.hidden=false;}
  canvas.addEventListener('webglcontextlost',lost);
  let dirty=true,visible=true,disposed=false,frame=0,last=0;
  const change=()=>{dirty=true;};controls.addEventListener('change',change);
  const observer=new ResizeObserver(()=>{const rect=canvas.getBoundingClientRect();if(rect.width&&rect.height){camera.aspect=rect.width/rect.height;const inspector=document.querySelector('.city-inspector');const reserved=inspector&&!inspector.classList.contains('is-collapsed')&&rect.width>850?Math.min(340,rect.width*.3):0;camera.setViewOffset(rect.width,rect.height,reserved*.45,0,rect.width,rect.height);camera.updateProjectionMatrix();renderer.setSize(rect.width,rect.height,false);dirty=true;}});observer.observe(canvas);
  const visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;dirty=true;});visibility.observe(canvas);
  function draw(time){if(disposed)return;frame=requestAnimationFrame(draw);if(!visible||document.hidden||time-last<(software?100:33))return;const delta=Math.min(.1,(time-last)/1000);last=time;controls.update(delta);if(animate){for(let i=0;i<cars.length;i++){cars[i].position.x+=delta*(i%2?1.5:-1.5);if(cars[i].position.x>21)cars[i].position.x=-21;if(cars[i].position.x< -21)cars[i].position.x=21;}dirty=true;}if(dirty){renderer.render(scene,camera);const rect=canvas.getBoundingClientRect();for(const item of labels){const point=item.position.clone().project(camera);item.element.style.left=((point.x+1)*rect.width/2)+'px';item.element.style.top=((-point.y+1)*rect.height/2)+'px';item.element.hidden=point.z>1||Math.abs(point.x)>1||Math.abs(point.y)>1;}dirty=false;}}
  frame=requestAnimationFrame(draw);
  return {
    cameraState:()=>({position:camera.position.toArray(),target:controls.target.toArray()}),
    reset(){camera.position.set(78,65,95);controls.target.set(0,3,0);controls.update();dirty=true;},
    dispose(){disposed=true;cancelAnimationFrame(frame);observer.disconnect();visibility.disconnect();controls.dispose();canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('webglcontextlost',lost);const geometries=new Set(),materials=new Set();scene.traverse(item=>{if(item.geometry)geometries.add(item.geometry);if(item.material)for(const m of Array.isArray(item.material)?item.material:[item.material])materials.add(m);});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());labelsLayer.remove();renderer.dispose?.();renderer.forceContextLoss?.();}
  };
}
