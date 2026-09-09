/*
 * NEXUS — service worker
 *
 * Existe por um motivo prático: o trabalho é apresentado numa feira, e rede de
 * feira cai. Depois de abrir o site uma vez com internet, tudo que ele precisa
 * fica guardado no navegador — inclusive os dois modelos .glb, que somam 17 MB,
 * e as fontes do Google.
 *
 * Estratégia: "cache primeiro, rede como reserva". Nada aqui é dinâmico — o
 * projeto inteiro roda no navegador, sem servidor — então servir do cache
 * nunca devolve conteúdo desatualizado de verdade. A troca de versão do cache
 * é o que publica uma atualização.
 */
const VERSAO = 'nexus-v1';

/** O mínimo para a página abrir sem rede. O resto entra conforme é pedido. */
const ESSENCIAIS = ['./', './index.html', './manifest.webmanifest', './icone.svg'];

/** Origens externas que também valem a pena guardar (as fontes). */
const EXTERNAS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(VERSAO)
      .then((cache) => cache.addAll(ESSENCIAIS))
      // se um dos essenciais falhar, o worker ainda assim assume: melhor um
      // cache parcial do que nenhum
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((c) => c !== VERSAO).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const req = evento.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const mesmaOrigem = url.origin === self.location.origin;
  const externaGuardavel = EXTERNAS.includes(url.origin);
  if (!mesmaOrigem && !externaGuardavel) return;

  evento.respondWith(
    caches.match(req).then((guardado) => {
      if (guardado) return guardado;

      return fetch(req)
        .then((resposta) => {
          // respostas opacas (as fontes) têm status 0 e mesmo assim servem
          const vale = resposta && (resposta.ok || resposta.type === 'opaque');
          if (vale) {
            const copia = resposta.clone();
            caches.open(VERSAO).then((cache) => cache.put(req, copia));
          }
          return resposta;
        })
        .catch(() => {
          // offline e sem cópia: numa navegação, devolve a própria página
          if (req.mode === 'navigate') return caches.match('./index.html');
          return Response.error();
        });
    }),
  );
});
