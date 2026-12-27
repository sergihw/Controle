const C='controle-v41';
const FILES=['./','index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png',
 'nyx/batb.webp','nyx/batl.webp','nyx/batr.webp','nyx/cal.webp','nyx/candle.webp','nyx/card.webp','nyx/castle.webp','nyx/chest.webp','nyx/coin.webp','nyx/fx.webp','nyx/heartb.webp','nyx/heartl.webp','nyx/heartr.webp','nyx/moon.webp','nyx/nyx.css?v=41','nyx/nyx.js?v=41','nyx/nyx.webp',
 'bibi/abajur.webp','bibi/arvore.webp','bibi/bfb.webp','bibi/bfl.webp','bibi/bfr.webp','bibi/bibi.css?v=41','bibi/bibi.js?v=41','bibi/bibi.webp?v=41','bibi/caixa.webp','bibi/calen.webp','bibi/cartao.webp','bibi/chico.webp?v=41','bibi/cofre.webp','bibi/corb.webp','bibi/corl.webp','bibi/corr.webp','bibi/flores.webp','bibi/moeda.webp','bibi/nuvem.webp'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(u=>new Request(u,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('controle-')&&x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
const put=(req,res)=>{if(res.ok||res.type==='opaque'){const cp=res.clone();caches.open(C).then(c=>c.put(req,cp))}return res};
const guardado=r=>caches.open(C).then(c=>c.match(r));
const RAIZ=new URL('./',self.location).pathname;
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const p=new URL(r.url).pathname;
  if(r.mode==='navigate'){
    /* só a página do Controle: rede primeiro, mas com sinal ruim (4 s) abre a guardada, que combina com os arquivos desta versão */
    if(p===RAIZ||p===RAIZ+'index.html'){const g=()=>guardado('index.html');
      e.respondWith(new Promise(ok=>{let f=0;const usa=()=>g().then(x=>{if(x&&!f){f=1;ok(x)}});const t=setTimeout(usa,4000);
        fetch(r).then(res=>{clearTimeout(t);if(f)return;if(res.ok){f=1;ok(res)}else g().then(x=>{f=1;ok(x||res)})}).catch(()=>{clearTimeout(t);g().then(x=>{if(!f){f=1;ok(x||Response.error())}})})}));return}
    e.respondWith(fetch(r).then(res=>put(r,res)).catch(()=>guardado(r).then(x=>x||Response.error())));return}
  e.respondWith(guardado(r).then(x=>x||fetch(r).then(res=>put(r,res))))});
