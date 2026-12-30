/* MAP OS — funcionamento sem internet (service worker). Versão: 2026-12-30-1
   Abre a página guardada quando não há internet. Com internet, busca sempre a versão nova
   (e guarda para a próxima vez). Ao publicar uma versão nova, troque o número acima. */
var VERSAO = 'mapos-2026-12-30-1';
var BASE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) {
    return Promise.all(BASE.map(function (u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (l) {
    return Promise.all(l.filter(function (k) { return k.indexOf(VERSAO) !== 0 && k.indexOf('mapos-') === 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function paginaPrincipal(req) {
  var rede = fetch(req.url.split('#')[0], { cache: 'no-cache' }).then(function (r) {
    if (r && r.ok) { var c2 = r.clone(); caches.open(VERSAO).then(function (c) { c.put('./index.html', c2.clone()); c.put('./', c2); }); }
    return r;
  });
  var guardada = caches.open(VERSAO).then(function (c) { return c.match('./index.html').then(function (r) { return r || c.match('./'); }); });
  // Com internet: espera a versão nova por até 6 s; sem resposta, abre a guardada (e atualiza para a próxima vez).
  var espera = new Promise(function (res) { setTimeout(function () { guardada.then(function (g) { if (g) res(g); }); }, 6000); });
  return Promise.race([rede.catch(function () { return guardada.then(function (g) { return g || Response.error(); }); }), espera])
    .then(function (r) { return r && r.ok ? r : guardada.then(function (g) { return g || r; }); });
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);
  // Só a página do MAP OS é guardada como principal. As páginas públicas (denúncia, parceria, time criativo) abrem direto.
  if (req.mode === 'navigate' && !/\/(index\.html)?$/.test(u.pathname)) return;
  if (req.mode === 'navigate' && u.origin === self.location.origin) { e.respondWith(paginaPrincipal(req)); return; }
  if (u.origin === self.location.origin) {
    e.respondWith(caches.open(VERSAO).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (g) {
        var rede = fetch(req).then(function (r) { if (r.ok) c.put(req, r.clone()); return r; });
        return g || rede;
      });
    }));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(VERSAO + '-fontes').then(function (c) {
      return c.match(req).then(function (g) {
        var rede = fetch(req).then(function (r) { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(function () { return g; });
        return g || rede;
      });
    }));
  }
});
