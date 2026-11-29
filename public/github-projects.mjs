// GitHub content is treated as plain text. No Markdown HTML, scripts, or commands run.
const plain=value=>String(value??'').replace(/!\[[^\]]*\]\([^)]*\)/g,'').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/<[^>]*>/g,'').replace(/[*_`]/g,'').trim();
const repoName=value=>{if(typeof value!=='string')return false;const parts=value.split('/');return parts.length===2&&/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(parts[0])&&/^[A-Za-z0-9_.-]{1,100}$/.test(parts[1])&&!['.','..'].includes(parts[1]);};
const normalize=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'');

export function analyzeRepository(repo,readme=null,now=new Date()) {
  const raw=typeof readme?.text==='string'?readme.text.slice(0,180000):'';
  const text=raw.replace(/```[\s\S]*?```/g,'').replace(/~~~[\s\S]*?~~~/g,'').replace(/<!--[\s\S]*?-->/g,'');
  const lines=text.split(/\r?\n/),features=[],roadmap=[];let section='';
  for(const line of lines){
    const heading=line.match(/^#{1,6}\s+(.+)/);if(heading){section=plain(heading[1]).toLowerCase();continue;}
    const checked=line.match(/^\s*[-*+]\s+\[([xX ])\]\s+(.+)/);
    if(checked){if(checked[1].toLowerCase()==='x')features.push(plain(checked[2]).slice(0,250));else roadmap.push(plain(checked[2]).slice(0,250));continue;}
    if(/features|capabilities|what (?:this project|it) does|implemented/.test(section)){
      const item=line.match(/^\s*[-*+]\s+(.+)/);if(item)features.push(plain(item[1]).slice(0,250));
    }
  }
  const explicit=lines.map(line=>plain(line.replace(/^\s*>\s?/, '').replace(/^#{1,6}\s+/,''))).join('\n').match(/^(?:project\s+)?status\s*[:–-]\s*(.+)$/im);
  let status={label:'Status not declared',stage:'Unknown',source:'No explicit project status found'};
  if(repo.archived)status={label:'Archived',stage:'Archived',source:'GitHub repository metadata'};
  else if(explicit){const value=plain(explicit[1]).split(/(?<=[.!?])\s/)[0].slice(0,90);status={label:value,stage:/incomplete|not.*ready|progress|development|alpha|beta|prototype|wip/i.test(value)?'Building':/complete|shipped|stable|production|released/i.test(value)?'Shipped':/idea|planned|concept/i.test(value)?'Ideas':'Unknown',source:'Declared in README; not independently verified'};}
  else if(repo.pushed_at&&!Number.isNaN(Date.parse(repo.pushed_at))){const days=Math.floor((now-new Date(repo.pushed_at))/86400000);if(days>=0&&days<=90)status={label:'Recently active',stage:'Building',source:'Inferred from a push within 90 days; completion is unknown'};}
  const suggestions=roadmap.slice(0,3).map(item=>({text:item,source:'Unchecked README task'}));
  if(!suggestions.length&&readme?.status==='missing')suggestions.push({text:'Add a README with the problem, setup steps, and a short demo.',source:'Suggestion based on missing README'});
  if(readme?.status==='ready'){
    if(!/\b(installation|getting started|quickstart|quick start|setup)\b/i.test(text)&&suggestions.length<3)suggestions.push({text:'Document a quickstart so someone else can run the project.',source:'Suggestion: no setup section detected'});
    if(!/\b(test|tests|testing)\b/i.test(text)&&suggestions.length<3)suggestions.push({text:'Document how to run tests and add a smoke test if one is missing.',source:'Suggestion: no testing instructions detected; code was not inspected'});
    if(!features.length&&suggestions.length<3)suggestions.push({text:'List the features that currently work and separate them from planned work.',source:'Suggestion: no feature list detected'});
  }
  if(readme?.status==='ready'&&!suggestions.length)suggestions.push({text:'Write down one next milestone and how you will verify it.',source:'General suggestion; no unchecked README tasks detected'});
  const summary=repo.description||lines.map(plain).find(line=>line.length>45&&!line.startsWith('#')&&!/^[-|!]/.test(line))||'No repository description supplied.';
  return {status,summary:summary.slice(0,650),features:[...new Set(features)].slice(0,6),suggestions,
    readmeStatus:readme?.status||'not-loaded',readmePath:readme?.path||null,readmeFetchedAt:readme?.fetchedAt||null,
    language:repo.language||'Not specified',topics:(repo.topics||[]).filter(t=>typeof t==='string').slice(0,8),
    pushedAt:repo.pushed_at||null,stars:repo.stargazers_count||0,fork:Boolean(repo.fork),
    url:repoName(repo.full_name)?`https://github.com/${repo.full_name}`:null};
}

export function cityProjects(projects,repos=[],readmes={},now=new Date()) {
  const used=new Set(),result=[];
  for(const repo of repos.filter(r=>repoName(r.full_name)&&r.private!==true)){
    const manual=projects.find(p=>!used.has(p.id)&&normalize(p.title)===normalize(repo.name));if(manual)used.add(manual.id);
    const info=analyzeRepository(repo,readmes[repo.full_name],now);
    result.push({id:manual?`project-${manual.id}`:`repo-${repo.id||repo.full_name.replace('/','-')}`,title:repo.name,description:info.summary,
      status:manual?.status||info.status.stage,statusLabel:manual?.status||info.status.label,statusSource:manual?'Your project lab (manually set)':info.status.source,
      next:manual?.next,tags:manual?.tags,repo,info});
  }
  for(const p of projects)if(!used.has(p.id))result.push({...p,id:`project-${p.id}`,statusLabel:p.status,statusSource:'Your project lab; no matching public GitHub repository',info:null});
  return result;
}

export function createReadmeLoader({fetcher=fetch,storage=null,now=Date.now}={}) {
  const memory=new Map(),inflight=new Map();
  function peek(fullName){
    if(!repoName(fullName))return null;
    let value=memory.get(fullName);if(!value&&storage)try{value=JSON.parse(storage.getItem(`path-readme-${fullName}`))}catch{}
    if(value&&typeof value.fetchedAt==='number'&&now()-value.fetchedAt<3600000&&['ready','missing'].includes(value.status)){memory.set(fullName,value);return value;}
    return null;
  }
  async function load(fullName,{force=false}={}){
    if(!repoName(fullName))throw Error('Invalid repository name');
    const cached=!force&&peek(fullName);if(cached)return cached;if(inflight.has(fullName))return inflight.get(fullName);
    const promise=(async()=>{
      let result;
      try{
        const response=await fetcher(`https://api.github.com/repos/${fullName.split('/').map(encodeURIComponent).join('/')}/readme`,{headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(12000)});
        if(response.status===404)result={status:'missing',text:'',fetchedAt:now()};
        else if(!response.ok)result={status:response.status===403||response.status===429?'rate-limited':'error',text:'',fetchedAt:now()};
        else {
          const data=await response.json();
          if(data.size>180000||typeof data.content!=='string'||data.content.length>250000||data.encoding!=='base64')result={status:'too-large',text:'',fetchedAt:now()};
          else {const bytes=Uint8Array.from(atob(data.content.replace(/\s/g,'')),c=>c.charCodeAt(0));result={status:'ready',text:new TextDecoder().decode(bytes),path:String(data.path||'README').slice(0,300),fetchedAt:now()};}
        }
      }catch{result={status:'error',text:'',fetchedAt:now()};}
      memory.set(fullName,result);
      if(storage&&['ready','missing'].includes(result.status))try{storage.setItem(`path-readme-${fullName}`,JSON.stringify(result))}catch{}
      return result;
    })();
    inflight.set(fullName,promise);try{return await promise}finally{inflight.delete(fullName);}
  }
  return {peek,load};
}
