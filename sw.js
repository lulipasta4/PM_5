const V="hauky-v12",
 SCOPE=self.registration.scope,
 U=p=>new URL(p,SCOPE).href,
 FILES=["./","index.html","manifest.json","css/base.css","css/modules.css","core/app.js","core/modules.js","modules/index.js","modules/counting/counting.js","modules/counting/counting.css","logo.jpg","icon-192.png","icon-512.png","icon-maskable-512.png",...Array.from({length:30},(_,i)=>"icons/"+String(i+1).padStart(2,"0")+".jpg")];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(U))));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;
 const u=new URL(e.request.url);
 if(u.origin===location.origin&&u.href.startsWith(U("wallpaper/"))){e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok){const c=n.clone();caches.open(V).then(x=>x.put(e.request,c))}return n})));return}
 e.respondWith(fetch(e.request).then(r=>{if(u.origin===location.origin&&r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match(U("index.html")))))});

self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(clients.matchAll({type:"window"}).then(l=>l.length?l[0].focus():clients.openWindow(SCOPE)))});
