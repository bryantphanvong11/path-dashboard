// Appearance is device-local; it never changes synced study progress.
export const appearanceModes=['system','light','dark'];
export function resolvedAppearance(mode,systemDark=false){return mode==='light'||mode==='dark'?mode:systemDark?'dark':'light';}
export function initAppearance(){
 const root=document.documentElement,media=matchMedia('(prefers-color-scheme: dark)');
 let mode='system';try{const saved=localStorage.getItem('path-appearance');if(appearanceModes.includes(saved))mode=saved;}catch{}
 function apply(){root.dataset.theme=resolvedAppearance(mode,media.matches);root.style.colorScheme=root.dataset.theme;document.querySelectorAll('[data-appearance]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.appearance===mode)));}
 function choose(next){if(!appearanceModes.includes(next))return;mode=next;try{localStorage.setItem('path-appearance',mode)}catch{}apply();document.dispatchEvent(new Event('path-appearance'));}
 media.addEventListener('change',()=>{if(mode==='system'){apply();document.dispatchEvent(new Event('path-appearance'));}});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-appearance]');if(b)choose(b.dataset.appearance);});
 apply();return {apply,choose};
}
if(typeof document!=='undefined')initAppearance();
