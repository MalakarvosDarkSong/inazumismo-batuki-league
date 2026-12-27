/* Shell red-primero (actualizar = recargar); packs de caras caché-primero. */
const C='batuki-web-v1';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.pathname.endsWith('.mp4'))return; /* vídeo intro: directo, sin SW */
  if(u.pathname.includes('/packs/')){
    e.respondWith(caches.open(C).then(c=>c.match(e.request).then(r=>r||
      fetch(e.request).then(n=>{c.put(e.request,n.clone());return n}))));
  }else{
    e.respondWith(fetch(e.request).then(n=>{
      const copia=n.clone();caches.open(C).then(c=>c.put(e.request,copia));return n;
    }).catch(()=>caches.match(e.request)));
  }
});
