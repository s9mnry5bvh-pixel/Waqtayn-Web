// Offline copy of the app. Raise V whenever any file in this folder changes.
const V='spt-14',F=['./','index.html','cities.csv','tz.js','config.js','native.js','qibla.js','kaaba.webp','more.js','privacy.html','manifest.webmanifest','fonts/alexandria-latin-wght-normal.woff2','fonts/alexandria-latin-ext-wght-normal.woff2','icons/mix-192.png'];
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('spt-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});

/* ---- reminders: the server's message is empty, so look up here what is due ---- */
addEventListener('push',e=>e.waitUntil((async()=>{let x;
 try{const r=await(await caches.open('waqtayn-data')).match('./reminders.json'),now=Date.now(),l=r?await r.json():[];x=l.filter(i=>i.at<=now+90e3&&i.at>now-16*60e3).at(-1)}catch{}
 // iPhone needs every message to show something.
 x??={at:Date.now(),title:'Prayer reminder',body:'Open Waqtayn to see the prayer times.'};
 await registration.showNotification(x.title,{body:x.body,tag:'waqtayn-'+x.at,icon:'icons/mix-192.png',badge:'icons/mix-192.png',timestamp:x.at,data:{at:x.at,adhan:x.sound||''}})})()));
addEventListener('notificationclick',e=>{const d=e.notification.data||{};e.notification.close();e.waitUntil((async()=>{const w=(await clients.matchAll({type:'window',includeUncontrolled:true}))[0];
 if(w){await w.focus().catch(()=>{});w.postMessage({opened:d})}else await clients.openWindow(`./#reminder-${d.at||0}-${d.adhan||''}`)})())});
