const CACHE='lensaid-public-v2.0.0';
const FILES=['./','index.html','styles.css','app.js','core.js','brand.js','library.js','frames.js','exifr.js','fflate.js','demo.jpg','icon.svg','touch.png','icon-192.png','icon-512.png','manifest.webmanifest'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>(key.startsWith('guangjian-') || key.startsWith('lensaid-')) && key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const request=event.request, url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin)return;
  if(!FILES.some(file=>new URL(file,self.registration.scope).pathname===url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try {
      const response=await fetch(request,{cache:'no-cache'});
      if(response.ok && !response.redirected) await cache.put(url.pathname,response.clone()).catch(()=>{});
      return response;
    } catch {
      return await cache.match(url.pathname) || Response.error();
    }
  })());
});
