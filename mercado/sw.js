/* Service worker só do Mercado. Ao mudar qualquer arquivo: subir V aqui e os ?v= no index.html.
   Ao trocar os arquivos da pasta ocr/: subir OCR. */
const V = '8';
const PREFIXO = 'mercado-';
const CACHE = PREFIXO + 'v' + V;
const OCR = PREFIXO + 'ocr-1';
const ARQUIVOS = ['./', 'estilo.css?v=' + V, 'logica.js?v=' + V, 'nota.js?v=' + V, 'app.js?v=' + V,
  'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'rubik.woff2',
  ...['sacola', 'hortifruti', 'carnes', 'frios', 'padaria', 'mercearia', 'bebidas', 'congelados', 'limpeza', 'higiene', 'pet', 'outros', 'moeda', 'carrinho', 'bau', 'cofre', 'nota', 'lixeira'].map(n => 'img-' + n + '.webp')];
const RAIZ = new URL('./', self.location).pathname;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIXO) && k !== CACHE && k !== OCR).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const guardado = r => caches.open(CACHE).then(c => c.match(r));

/* Rede primeiro. Sem rede, com erro do servidor ou com sinal ruim (4 s), abre a página guardada,
   que combina com os arquivos desta versão. */
async function pagina(req) {
  const rede = fetch(req).then(r => { if (!r.ok && r.type !== 'opaqueredirect') throw r; return r; });
  const espera = new Promise((_, falha) => setTimeout(falha, 4000));
  try { return await Promise.race([rede, espera]); } catch (motivo) {
    const c = await guardado('./');
    if (c) return c;
    return motivo instanceof Response ? motivo : rede.catch(r => r instanceof Response ? r : Response.error());
  }
}

/* O leitor de notas é pesado: só entra no aparelho no primeiro uso, e aí funciona sem internet. */
async function leitor(e) {
  const c = await caches.open(OCR), tem = await c.match(e.request);
  if (tem) return tem;
  const r = await fetch(e.request);
  if (r.status === 200) e.waitUntil(c.put(e.request, r.clone()).catch(() => { /* sem espaço: segue sem guardar */ }));
  return r;
}

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(RAIZ)) return;
  if (r.mode === 'navigate') {
    if (u.pathname === RAIZ || u.pathname === RAIZ + 'index.html') e.respondWith(pagina(r));
    return;
  }
  if (u.pathname.startsWith(RAIZ + 'ocr/')) { e.respondWith(leitor(e)); return; }
  e.respondWith(guardado(r).then(x => x || fetch(r)));
});
