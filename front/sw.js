const CACHE = 'financas-v1';

const ASSETS_ESTATICOS = [
    '/',
    '/index.html',
    '/styles/geral.css',
    '/styles/layout/main.css',
    '/styles/layout/header.css',
    '/styles/pages/dashboard.css',
    '/styles/pages/extrato.css',
    '/styles/pages/investimentos.css',
    '/styles/pages/notificacoes.css',
    '/scripts/main.js',
    '/assets/images/logo.png',
    '/manifest.json'
];

// Instalação: pré-carrega os assets estáticos
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE).then(cache => cache.addAll(ASSETS_ESTATICOS))
    );
    self.skipWaiting();
});

// Ativação: limpa caches antigos
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys.filter(k => k !== CACHE).map(k => caches.delete(k))
            )
        )
    );
    self.clients.claim();
});

// Fetch: cache-first para assets, network-first para API
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);

    // API: network-first (tenta rede, cai no cache se offline)
    if (url.pathname.startsWith('/api/')) {
        event.respondWith(
            fetch(event.request)
                .then(res => {
                    const clone = res.clone();
                    caches.open(CACHE).then(cache => cache.put(event.request, clone));
                    return res;
                })
                .catch(() => caches.match(event.request))
        );
        return;
    }

    // Assets estáticos: cache-first
    event.respondWith(
        caches.match(event.request).then(cached => {
            if (cached) return cached;
            return fetch(event.request).then(res => {
                if (res && res.status === 200 && res.type === 'basic') {
                    const clone = res.clone();
                    caches.open(CACHE).then(cache => cache.put(event.request, clone));
                }
                return res;
            });
        })
    );
});
