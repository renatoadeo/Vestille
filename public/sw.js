// Service worker da Vestille: deixa o app abrir rápido e sem internet.
// Dados do guarda-roupa (Supabase) nunca passam pelo cache.
const VERSAO = "vestille-v6";
const BASICO = ["/", "/icon.svg", "/favicon.svg", "/favicon.ico", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(BASICO)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;

  // Páginas: tenta a rede primeiro e cai para a cópia guardada sem internet.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copia = res.clone();
          // Cada página guarda a própria cópia (antes os guias sobrescreviam a inicial)
          if (res.ok) caches.open(VERSAO).then((c) => c.put(url.pathname, copia));
          return res;
        })
        .catch(() => caches.match(url.pathname).then((salvo) => salvo || caches.match("/"))),
    );
    return;
  }

  // Arquivos do build e ícones: não mudam, então o cache vem primeiro.
  if (url.pathname.startsWith("/_next/static/") || BASICO.includes(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (salvo) =>
          salvo ||
          fetch(req).then((res) => {
            const copia = res.clone();
            caches.open(VERSAO).then((c) => c.put(req, copia));
            return res;
          }),
      ),
    );
  }
});
