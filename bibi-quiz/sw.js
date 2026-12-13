/* Bibi Quiz — funciona offline (Solo e Mesmo aparelho) */
const V = "bq-v1";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-180.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("bq-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  // página: tenta a rede primeiro (pega versão nova), sem internet usa a guardada
  if (r.mode === "navigate") {
    e.respondWith(fetch(r, { cache: "no-store" }).then(res => {
      const cp = res.clone(); caches.open(V).then(c => c.put("./", cp)); return res;
    }).catch(() => caches.match("./").then(x => x || caches.match("./index.html"))));
    return;
  }
  // fontes, PeerJS e arquivos daqui: usa o guardado e atualiza por trás
  const ok = u.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname) || /(unpkg\.com|jsdelivr\.net|cdnjs\.cloudflare\.com)$/.test(u.hostname);
  if (!ok) return;
  e.respondWith(caches.open(V).then(c => c.match(r).then(hit => {
    const net = fetch(r).then(res => { if (res && (res.ok || res.type === "opaque")) c.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});
