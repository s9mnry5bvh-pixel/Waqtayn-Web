// Offline copy of the app. Raise V whenever any file in this folder changes.
const V='spt-8',F=['./','index.html','cities.csv','tz.js','native.js','qibla.js','kaaba.webp','more.js','privacy.html','manifest.webmanifest','fonts/alexandria-latin-wght-normal.woff2','fonts/alexandria-latin-ext-wght-normal.woff2','icons/mosque-192.png'];
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('spt-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
