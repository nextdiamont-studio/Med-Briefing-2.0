// Background Audio Service Worker para Med Briefing
// Mantém gravação de áudio funcionando em background no iOS/Android

const SW_VERSION = '1.0.0';

// Estado da gravação
let isRecording = false;
let keepAliveInterval = null;

// Log com prefixo
const log = (msg, ...args) => console.log(`[BG-Audio-SW] ${msg}`, ...args);

// Instalação
self.addEventListener('install', (event) => {
  log('Instalando v' + SW_VERSION);
  self.skipWaiting();
});

// Ativação
self.addEventListener('activate', (event) => {
  log('Ativado v' + SW_VERSION);
  event.waitUntil(self.clients.claim());
});

// Mensagens do cliente
self.addEventListener('message', (event) => {
  const { type, data } = event.data || {};

  switch (type) {
    case 'RECORDING_START':
      log('Gravação iniciada');
      isRecording = true;
      startKeepAlive();
      break;

    case 'RECORDING_STOP':
      log('Gravação parada');
      isRecording = false;
      stopKeepAlive();
      break;

    case 'PING':
      // Responde ao ping para manter conexão ativa
      event.source?.postMessage({ type: 'PONG', timestamp: Date.now() });
      break;

    case 'GET_STATUS':
      event.source?.postMessage({
        type: 'STATUS',
        isRecording,
        version: SW_VERSION
      });
      break;

    default:
      log('Mensagem desconhecida:', type);
  }
});

// Mantém o SW ativo durante gravação
function startKeepAlive() {
  if (keepAliveInterval) return;

  keepAliveInterval = setInterval(() => {
    if (isRecording) {
      // Notifica todos os clientes que ainda está ativo
      self.clients.matchAll().then(clients => {
        clients.forEach(client => {
          client.postMessage({ type: 'KEEP_ALIVE', timestamp: Date.now() });
        });
      });
    }
  }, 10000); // A cada 10 segundos

  log('Keep-alive iniciado');
}

function stopKeepAlive() {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
    log('Keep-alive parado');
  }
}

// Fetch - permite que arquivos de áudio sejam acessados
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Para arquivos de áudio, sempre tenta a rede
  if (url.pathname.endsWith('.mp3') ||
      url.pathname.endsWith('.wav') ||
      url.pathname.endsWith('.webm') ||
      url.pathname.endsWith('.ogg')) {
    event.respondWith(
      fetch(event.request).catch(() => {
        // Se offline, tenta cache
        return caches.match(event.request);
      })
    );
  }
});

// Notificação push (para futuro uso - manter gravação ativa)
self.addEventListener('push', (event) => {
  if (isRecording) {
    log('Push recebido durante gravação - mantendo ativo');
  }
});

log('Service Worker carregado');
