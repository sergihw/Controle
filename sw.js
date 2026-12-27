const C='controle-v39';
const FILES=['./','index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png',
 'nyx/batb.webp','nyx/batl.webp','nyx/batr.webp','nyx/cal.webp','nyx/candle.webp','nyx/card.webp','nyx/castle.webp','nyx/chest.webp','nyx/coin.webp','nyx/fx.webp','nyx/heartb.webp','nyx/heartl.webp','nyx/heartr.webp','nyx/moon.webp','nyx/nyx.css?v=39','nyx/nyx.js?v=39','nyx/nyx.webp',
 'bibi/abajur.webp','bibi/arvore.webp','bibi/bfb.webp','bibi/bfl.webp','bibi/bfr.webp','bibi/bibi.css?v=39','bibi/bibi.js?v=39','bibi/bibi.webp?v=39','bibi/caixa.webp','bibi/calen.webp','bibi/cartao.webp','bibi/chico.webp?v=39','bibi/cofre.webp','bibi/corb.webp','bibi/corl.webp','bibi/corr.webp','bibi/flores.webp','bibi/moeda.webp','bibi/nuvem.webp'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(u=>new Request(u,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
const put=(req,res)=>{const cp=res.clone();caches.open(C).then(c=>c.put(req,cp));return res};
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;
  if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>put(r,res)).catch(()=>caches.match(r).then(x=>x||caches.match('index.html'))));return}
  e.respondWith(caches.match(r).then(x=>x||fetch(r).then(res=>put(r,res))))});
