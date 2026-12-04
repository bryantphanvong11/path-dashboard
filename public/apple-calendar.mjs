// File contents stay in a short-lived worker and then this tab's connection state.
export function readAppleCalendar(file,{workerFactory=()=>new Worker('/calendar-worker.js',{type:'module'}),now=Date.now(),timeout=6000}={}){
 if(!file||!file.name?.toLowerCase().endsWith('.ics')||file.size>1000000)return Promise.reject(Error('Choose an .ics calendar file smaller than 1 MB.'));
 return new Promise((resolve,reject)=>{
  const worker=workerFactory();let settled=false;
  const finish=(error,result)=>{if(settled)return;settled=true;clearTimeout(timer);worker.terminate();error?reject(Error(error)):resolve(result);};
  const timer=setTimeout(()=>finish('This calendar took too long to read. Try a smaller export.'),timeout);
  worker.onmessage=({data})=>finish(data.error,data.result);
  worker.onerror=()=>finish('Could not read the calendar. Try exporting it again.');
  file.text().then(text=>{if(!settled)worker.postMessage({text,now});}).catch(()=>finish('Could not open that file.'));
 });
}
