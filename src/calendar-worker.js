import {parseCalendar} from './calendar-import.js';
self.onmessage=({data})=>{try{self.postMessage({result:parseCalendar(data.text,new Date(data.now))});}catch(e){self.postMessage({error:e.message});}};
