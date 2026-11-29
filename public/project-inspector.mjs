const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function projectInspector(building) {
  const p=building.project,info=p.info;
  if(!info)return `<p class="city-source-note">${esc(p.statusSource)}.</p><h3>Your next step</h3><p>${esc(p.next||'Add your repository to GitHub so the island can load its README.')}</p><p class="city-source-note">This idea is saved in your project lab. No public repository was matched by name.</p>`;
  const status=info.readmeStatus;
  const readmeMessage=({loading:'Loading README from GitHub…','not-loaded':'Select this island to load its README.',missing:'This repository has no accessible README.','rate-limited':'GitHub rate limit reached. Try refreshing later.',error:'README could not be loaded. You can retry.','too-large':'README exceeds the preview size limit. Open it on GitHub.'})[status];
  return `<div class="island-facts"><span>${esc(info.language)}</span><span>${info.stars} stars</span>${info.fork?'<span>Fork</span>':''}</div>
    <p class="city-source-note">Status source: ${esc(p.statusSource)}.</p>${info.status.source!==p.statusSource?`<p class="city-source-note">GitHub/README: ${esc(info.status.label)} · ${esc(info.status.source)}.</p>`:''}
    ${info.pushedAt?`<p class="city-source-note">Last push: ${esc(new Date(info.pushedAt).toLocaleDateString())}</p>`:''}
    ${info.topics.length?`<p class="island-topics">${info.topics.map(esc).join(' · ')}</p>`:''}
    <div class="island-readme-heading"><h3>README intelligence</h3><button class="text-button" data-readme-refresh="${esc(p.repo.full_name)}">${status==='loading'?'Loading…':'Refresh'}</button></div>
    ${readmeMessage?`<p class="city-source-note" role="status">${esc(readmeMessage)}</p>`:''}
    ${status==='ready'?`<h4>Documented capabilities</h4>${info.features.length?`<ul>${info.features.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`:'<p class="city-source-note">No feature checklist or feature list detected.</p>'}<p class="city-source-note">README claims, not a code audit.</p>`:''}
    ${info.suggestions.length?`<h4>Suggested next steps</h4><ul class="island-suggestions">${info.suggestions.map(item=>`<li>${esc(item.text)}<small>${esc(item.source)}</small></li>`).join('')}</ul>`:''}
    ${p.next?`<h4>Your next step</h4><p>${esc(p.next)}</p>`:''}
    <div class="island-source-links"><a href="${esc(info.url)}#readme" target="_blank" rel="noopener">Read source README</a><span>Public GitHub data${info.readmeFetchedAt?' · README checked '+esc(new Date(info.readmeFetchedAt).toLocaleTimeString()):''}</span></div>`;
}
