const CACHE='2n-shell-1796727955';
const SHELL=['./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{}).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
// index.html 永远走网络优先：升级后不会再被旧缓存挡住
self.addEventListener('fetch',e=>{
  const req=e.request,u=new URL(req.url);
  if(u.origin!==location.origin) return;
  if(req.method!=='GET') return;
  if(u.pathname.indexOf('/data/live/')>=0){   /* 实时镜像：必须走网络，不能被缓存钉在第一次拿到的旧盘面上 */
    e.respondWith(fetch(req,{cache:'no-store'}).catch(()=>caches.match(req)));
    return;
  }
  const isDoc=req.mode==='navigate'||u.pathname.endsWith('/')||u.pathname.endsWith('/index.html');
  if(isDoc){
    e.respondWith(fetch(req,{cache:'no-store'}).then(r=>{
      const cp=r.clone();caches.open(CACHE).then(c=>c.put('./index.html',cp)).catch(()=>{});return r;
    }).catch(()=>caches.match('./index.html').then(h=>h||caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(r=>{
    const cp=r.clone();caches.open(CACHE).then(c=>c.put(req,cp)).catch(()=>{});return r;
  }).catch(()=>null)));
});
