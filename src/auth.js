import {createClient} from '@supabase/supabase-js';
let client,activeUser;
export let viewer=null;
const panel=document.querySelector('#auth-panel'),message=document.querySelector('#auth-message'),login=document.querySelector('#login');
const retry=document.querySelector('#auth-retry'),switchAccount=document.querySelector('#auth-switch');
retry.onclick=()=>location.reload();
switchAccount.onclick=async()=>{try{const {error:e}=await client.auth.signOut({scope:'local'});if(e)throw e;location.replace(location.origin+'/')}catch(e){error(e.message)}};
function error(text){message.textContent=text;panel.hidden=false;login.disabled=!client;retry.hidden=false;switchAccount.hidden=!client;}
export async function authFetch(url,options={}){
 const {data,error:sessionError}=await client.auth.getSession();
 if(sessionError||!data.session)throw Error('Your session expired. Sign out, then sign in again.');
 if(activeUser&&data.session.user.id!==activeUser){location.reload();throw Error('Account changed. Reloading your workspace.');}
 return fetch(url,{...options,headers:{...options.headers,Authorization:`Bearer ${data.session.access_token}`}});
}
async function start(){
 try{
  const r=await fetch('/api/config',{cache:'no-store'}),config=await r.json();if(!r.ok)throw Error(config.error);
  client=createClient(config.supabaseUrl,config.supabaseKey,{auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}});
  login.disabled=false;
  login.onclick=async()=>{login.disabled=true;try{const {error:e}=await client.auth.signInWithOAuth({provider:'github',options:{redirectTo:location.origin+'/'}});if(e)throw e}catch(e){error(e.message||'Could not open GitHub sign-in. Please try again.')}};
  const {data,error:e}=await client.auth.getSession();if(e)throw e;
  if(!data.session){message.textContent='Sign in to access your private study goals, projects, and progress on any device.';return}
  activeUser=data.session.user.id;
  const check=await authFetch('/api/progress',{cache:'no-store'});const result=await check.json();if(!check.ok)throw Error(result.error);
  viewer=result.profile;panel.hidden=true;document.querySelector('aside').inert=false;document.querySelector('main').inert=false;
  document.querySelector('#sign-out').hidden=false;
  document.querySelector('#sign-out').onclick=async()=>{
   document.dispatchEvent(new Event('path-before-signout'));
   const pending=(()=>{try{return JSON.parse(localStorage.getItem(`path-cloud-${activeUser}`))?.pending?.length||0}catch{return 0}})();
   if(pending&&!confirm('Some changes have not synced. They will stay on this device, but will not appear elsewhere until you return. Sign out?'))return;
   await client.auth.signOut({scope:'local'});location.replace(location.origin+'/');
  };
  client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.replace(location.origin+'/')});
  await import('/app.js');
 }catch(e){error(e.message||'Sign-in is temporarily unavailable. Try reloading.')}
}
void start();

