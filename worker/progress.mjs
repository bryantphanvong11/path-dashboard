const collections = ['tasks','sessions','projects'];
const safeKey = key => typeof key === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(key) && !['__proto__','prototype','constructor'].includes(key);
const text = (v,n=4000) => typeof v === 'string' && v.length <= n;
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
export function validState(s) {
  if (!s || s.version!==1 || !text(s.username,39) || !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(s.username) || !Number.isFinite(s.goal) || s.goal<1 || s.goal>100) return false;
  if (!collections.every(k=>Array.isArray(s[k]) && s[k].length<=5000)) return false;
  for(const k of collections){const ids=new Set();for(const x of s[k]) {if(!x || !safeKey(x.id) || ids.has(x.id))return false;ids.add(x.id);
    if(k==='tasks' && !(text(x.title,500)&&text(x.category,100)&&date(x.date)&&typeof x.done==='boolean'))return false;
    if(k==='sessions' && !(text(x.topic,500)&&date(x.date)&&Number.isFinite(x.minutes)&&x.minutes>0&&x.minutes<=1440&&(x.seconds===undefined?(x.minutes>=1):(Number.isInteger(x.seconds)&&x.seconds>=1&&x.seconds<=86400&&Math.abs(x.minutes*60-x.seconds)<0.000001))))return false;
    if(k==='projects' && !(text(x.title,500)&&text(x.description)&&text(x.next)&&text(x.tags,500)&&['Ideas','Building','Shipped'].includes(x.status)))return false;
  }}
  if(!s.reviews || typeof s.reviews!=='object' || Array.isArray(s.reviews) || Object.keys(s.reviews).length>1000)return false;
  return Object.entries(s.reviews).every(([k,r])=>date(k)&&r&&['wins','learned','next'].every(f=>text(r[f])));
}
export function diff(before,after){
  const ops=[];
  for(const k of ['goal','username'])if(before[k]!==after[k])ops.push({type:'setting',key:k,value:after[k]});
  for(const col of collections){const a=new Map(before[col].map(x=>[x.id,x])),b=new Map(after[col].map(x=>[x.id,x]));
    for(const [id,v] of b){const old=a.get(id);if(!old)ops.push({type:'add',collection:col,id,value:v});else {const changed={};for(const k of Object.keys(v))if(k!=='id' && JSON.stringify(v[k])!==JSON.stringify(old[k]))changed[k]=v[k];if(Object.keys(changed).length)ops.push({type:'update',collection:col,id,value:changed});}}
    for(const id of a.keys())if(!b.has(id))ops.push({type:'remove',collection:col,id});
  }
  for(const [key,r] of Object.entries(after.reviews))if(JSON.stringify(before.reviews[key])!==JSON.stringify(r))ops.push({type:'review',key,value:r});
  for(const key of Object.keys(before.reviews))if(!Object.hasOwn(after.reviews,key))ops.push({type:'remove-review',key});
  return ops;
}
export function applyOps(state,ops){
  if(!Array.isArray(ops)||ops.length>20000)throw Error('Invalid update');
  const next=structuredClone(state);
  for(const op of ops){
    if(!op || typeof op!=='object')throw Error('Invalid update');
    if(op.type==='setting'){if(!['goal','username'].includes(op.key))throw Error('Invalid setting');next[op.key]=op.value;}
    else if(op.type==='review'||op.type==='remove-review'){if(!date(op.key))throw Error('Invalid review');if(op.type==='review')next.reviews[op.key]=op.value;else delete next.reviews[op.key];}
    else {if(!collections.includes(op.collection)||!safeKey(op.id))throw Error('Invalid record');const list=next[op.collection],i=list.findIndex(x=>x.id===op.id);
      if(op.type==='remove'){if(i>=0)list.splice(i,1);}
      else if(op.type==='add'){if(i<0)list.push({...op.value,id:op.id});}
      else if(op.type==='update'){if(!op.value||typeof op.value!=='object'||Object.keys(op.value).some(k=>!safeKey(k)||k==='id'))throw Error('Invalid fields');if(i>=0)list[i]={...list[i],...op.value,id:op.id};}
      else throw Error('Invalid operation');
    }
  }
  if(!validState(next)||JSON.stringify(next).length>1500000)throw Error('Invalid progress data');
  return next;
}
