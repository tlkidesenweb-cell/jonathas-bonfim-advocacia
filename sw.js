/*
 * Service worker: deixa o site, a área do cliente e o painel instaláveis e abrindo mesmo com internet fraca.
 * Páginas e scripts vêm sempre da rede primeiro (para receber atualizações) e usam a cópia guardada só se a rede falhar.
 * Nada que passa pelo servidor do escritório (Apps Script) é guardado aqui.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
const VERSAO = 'advocacia-v10';
const ARQUIVOS = [
  './', 'index.html', 'cliente.html', 'painel.html', 'privacidade.html',
  'css/estilo.css', 'js/config.js',
  'js/core/api.js', 'js/core/ui.js', 'js/core/tema.js', 'js/core/revisor.js', 'js/core/tradutor.js',
  'js/site.js',
  'js/cliente/base.js', 'js/cliente/inicio.js', 'js/cliente/casos.js', 'js/cliente/demandas.js', 'js/cliente/pagamentos.js',
  'js/cliente/documentos.js', 'js/cliente/reunioes.js', 'js/cliente/propostas.js', 'js/cliente/dados.js',
  'js/painel/base.js', 'js/painel/hoje.js', 'js/painel/crm.js', 'js/painel/clientes.js', 'js/painel/mensalistas.js', 'js/painel/site.js', 'js/painel/config.js',
  'assets/img/brasao-navy.png', 'assets/img/brasao-branca.png', 'assets/img/logo-navy.png', 'assets/img/logo-branca.png',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/favicon-64.png'
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(VERSAO).then((c) => Promise.all(ARQUIVOS.map((a) => c.add(a).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // servidor do escritório, fontes e serviços externos: direto da rede
  ev.respondWith(
    fetch(req).then((resp) => {
      if (resp && resp.ok && resp.type === 'basic') { const copia = resp.clone(); caches.open(VERSAO).then((c) => c.put(req, copia)); }
      return resp;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
