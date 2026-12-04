import {createClient} from '@supabase/supabase-js';
let client,activeUser;
export let viewer=null;
const panel=document.querySelector('#auth-panel'),message=document.querySelector('#auth-message'),login=document.querySelector('#login');
function error(text){message.textContent=text;panel.hidden=false;login.disabled=!client;}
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
  login.onclick=async()=>{login.disabled=true;const {error:e}=await client.auth.signInWithOAuth({provider:'github',options:{redirectTo:location.origin+'/'}});if(e){login.disabled=false;error(e.message)}};
  const {data,error:e}=await client.auth.getSession();if(e)throw e;
  if(!data.session){message.textContent='Sign in with GitHub to create your private workspace or return to your saved progress.';return}
  activeUser=data.session.user.id;
  async function signOut(){
   document.dispatchEvent(new Event('path-before-signout'));
   const pending=(()=>{try{return JSON.parse(localStorage.getItem(`path-cloud-${activeUser}`))?.pending?.length||0}catch{return 0}})();
   if(pending&&!confirm('Some changes have not synced. They will stay on this device, but will not appear elsewhere until you return. Sign out?'))return;
   await client.auth.signOut({scope:'local'});location.replace(location.origin+'/');
  }
  const signOutButton=document.querySelector('#sign-out');signOutButton.hidden=false;signOutButton.onclick=signOut;
  const switchAccount=document.querySelector('#auth-sign-out');switchAccount.hidden=false;switchAccount.onclick=signOut;
  const check=await authFetch('/api/progress',{cache:'no-store'});const result=await check.json();if(!check.ok)throw Error(result.error);
  viewer=result.profile;panel.hidden=true;
  client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.replace(location.origin+'/')});
  await import('/app.js');
 }catch(e){error(e.message||'Sign-in is temporarily unavailable. Try reloading.')}
}
void start();
