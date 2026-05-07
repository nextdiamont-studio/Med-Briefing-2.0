// Service Worker para Med Briefing PWA
// Versao do cache - incrementar quando houver mudancas
const CACHE_VERSION = 'v2.0.1';
const CACHE_NAME = `med-briefing-${CACHE_VERSION}`;

// Arquivos essenciais para cache (funcionamento offline)
const ESSENTIAL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg',
  '/favicon.png',
  '/apple-touch-icon.png',
  '/audio-processor.js',
  '/background-audio-sw.js',
  '/silence.mp3',
  // Icones
  '/icons/icon-72x72.png',
  '/icons/icon-96x96.png',
  '/icons/icon-128x128.png',
  '/icons/icon-144x144.png',
  '/icons/icon-152x152.png',
  '/icons/icon-167x167.png',
  '/icons/icon-180x180.png',
  '/icons/icon-192x192.png',
  '/icons/icon-384x384.png',
  '/icons/icon-512x512.png',
];

// Instalação do Service Worker
self.addEventListener('install', (event) => {
  console.log('[SW] Instalando Service Worker...');

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Cache aberto, adicionando assets essenciais');
        return cache.addAll(ESSENTIAL_ASSETS);
      })
      .then(() => {
        console.log('[SW] Assets essenciais em cache');
        // Força ativação imediata
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[SW] Erro ao cachear assets:', error);
      })
  );
});

// Ativação do Service Worker
self.addEventListener('activate', (event) => {
  console.log('[SW] Ativando Service Worker...');

  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        // Remove caches antigos
        return Promise.all(
          cacheNames
            .filter((name) => name.startsWith('med-briefing-') && name !== CACHE_NAME)
            .map((name) => {
              console.log('[SW] Removendo cache antigo:', name);
              return caches.delete(name);
            })
        );
      })
      .then(() => {
        console.log('[SW] Service Worker ativado');
        // Toma controle de todas as páginas imediatamente
        return self.clients.claim();
      })
  );
});

// Interceptação de requisições (Network First com fallback para cache)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Ignora requisições para APIs externas
  if (!url.origin.includes(self.location.origin)) {
    return;
  }

  // Ignora requisições não-GET
  if (event.request.method !== 'GET') {
    return;
  }

  // Para arquivos de áudio, sempre tenta rede primeiro
  if (url.pathname.endsWith('.mp3') || url.pathname.endsWith('.wav')) {
    event.respondWith(
      fetch(event.request)
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Para outros assets, usa estratégia Network First
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Se a resposta for válida, armazena em cache
        if (response && response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME)
            .then((cache) => {
              cache.put(event.request, responseClone);
            });
        }
        return response;
      })
      .catch(() => {
        // Se falhar, tenta retornar do cache
        return caches.match(event.request)
          .then((cachedResponse) => {
            if (cachedResponse) {
              return cachedResponse;
            }
            // Se não estiver em cache e for navegação, retorna index.html
            if (event.request.mode === 'navigate') {
              return caches.match('/index.html');
            }
            return new Response('Offline', { status: 503 });
          });
      })
  );
});

// Mensagens do cliente (para controle de gravação)
self.addEventListener('message', (event) => {
  console.log('[SW] Mensagem recebida:', event.data);

  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data && event.data.type === 'RECORDING_STARTED') {
    console.log('[SW] Gravação iniciada - mantendo SW ativo');
    // Podemos usar isso para manter o SW acordado se necessário
  }

  if (event.data && event.data.type === 'RECORDING_STOPPED') {
    console.log('[SW] Gravação parada');
  }
});

// Background Sync para upload de gravações quando voltar online
self.addEventListener('sync', (event) => {
  console.log('[SW] Evento de sync:', event.tag);

  if (event.tag === 'upload-recording') {
    event.waitUntil(
      // Aqui poderia implementar lógica de upload em background
      Promise.resolve()
    );
  }
});

// Push notifications (para futuro uso)
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();
    console.log('[SW] Push recebido:', data);

    event.waitUntil(
      self.registration.showNotification(data.title || 'Med Briefing', {
        body: data.body || 'Nova notificação',
        icon: '/icons/icon-192x192.png',
        badge: '/icons/icon-72x72.png',
        tag: data.tag || 'default',
      })
    );
  }
});

console.log('[SW] Service Worker carregado');
