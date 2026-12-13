"use strict";
const cacheName='vertales-offline-20',shell=['/offline','/js/offline.js'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(shell.map(x=>new Request(x,{cache:'reload',credentials:'omit'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('vertales-offline-')&&key!==cacheName)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(shell.includes(u.pathname))e.respondWith(caches.open(cacheName).then(async c=>await c.match(u.pathname)||fetch(e.request)));
 else if(e.request.mode==='navigate'&&/^\/(?:|okur|oduller|kitaplik|kesfet|takvim|seri\/[^/]+(?:\/\d+)?)$/.test(u.pathname)){
  e.respondWith(fetch(e.request).catch(async()=> (await caches.open(cacheName)).match('/offline')));
 }
});
self.addEventListener("push", e => {
  const veri = e.data?.json() || {};
  e.waitUntil(self.registration.showNotification(veri.baslik || "Vertales", {
    body: veri.metin || "Yeni bölüm yayında.", icon: "/simge-192.png", badge: "/favicon.png",
    tag: veri.etiket, data: { yol: veri.yol }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const yol = e.notification.data?.yol || "";
  const url = new URL(/^\/seri\/[a-z0-9-]+\/\d+(?:\?duyuru=\d+)?$/.test(yol) ? yol : "/kitaplik", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(pencereler => {
    const acik = pencereler.find(p => p.url === url);
    return acik ? acik.focus() : self.clients.openWindow(url);
  }));
});
