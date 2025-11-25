// Service Worker - background-audio-sw.js
// Proprietary code for background audio capture on iPhone with screen off

let keepAliveInterval = null;

self.addEventListener('install', event => {
  console.log('[BackgroundAudioSW] Installing...');
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  console.log('[BackgroundAudioSW] Activating...');
  event.waitUntil(clients.claim());
});

// Mantém o áudio ativo em background
self.addEventListener('message', event => {
  console.log('[BackgroundAudioSW] Message received:', event.data);

  if (event.data.type === 'START_AUDIO') {
    console.log('[BackgroundAudioSW] Starting background audio keep-alive');

    // Limpa interval anterior se existir
    if (keepAliveInterval) {
      clearInterval(keepAliveInterval);
    }

    // Mantém o worker vivo com notificações silenciosas
    keepAliveInterval = setInterval(() => {
      self.registration.showNotification('Med Briefing', {
        body: 'Gravacao em andamento...',
        silent: true,
        requireInteraction: false,
        tag: 'recording-progress',
        icon: '/icons/icon-192x192.png',
        badge: '/icons/icon-72x72.png'
      }).then(() => {
        // Remove a notificação imediatamente para ser discreto
        setTimeout(() => {
          self.registration.getNotifications({ tag: 'recording-progress' })
            .then(notifications => {
              notifications.forEach(n => n.close());
            });
        }, 1000);
      }).catch(err => {
        console.log('[BackgroundAudioSW] Notification error (expected on some devices):', err);
      });
    }, 20000);

    // Confirma início
    event.source?.postMessage({ type: 'AUDIO_STARTED' });
  }

  if (event.data.type === 'STOP_AUDIO') {
    console.log('[BackgroundAudioSW] Stopping background audio keep-alive');

    if (keepAliveInterval) {
      clearInterval(keepAliveInterval);
      keepAliveInterval = null;
    }

    // Remove notificações pendentes
    self.registration.getNotifications({ tag: 'recording-progress' })
      .then(notifications => {
        notifications.forEach(n => n.close());
      });

    event.source?.postMessage({ type: 'AUDIO_STOPPED' });
  }
});

// Interceptação de requisições para manter contexto ativo
self.addEventListener('fetch', event => {
  // Para requisições keepalive, responde imediatamente
  if (event.request.url.includes('keepalive')) {
    event.respondWith(new Response('ok', { status: 200 }));
    return;
  }
});

console.log('[BackgroundAudioSW] Service Worker loaded');
