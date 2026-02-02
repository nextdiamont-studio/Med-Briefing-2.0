import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import './index.css'
import App from './App.tsx'

// Registra Service Workers para PWA e gravação em background
const registerServiceWorkers = async () => {
  if ('serviceWorker' in navigator) {
    try {
      // Registra o SW principal
      const mainSW = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      });
      console.log('[App] Service Worker principal registrado:', mainSW.scope);

      // Registra o SW de background audio (para iOS)
      const bgAudioSW = await navigator.serviceWorker.register('/background-audio-sw.js', {
        scope: '/'
      });
      console.log('[App] Background Audio SW registrado:', bgAudioSW.scope);

      // Listener para mensagens do SW
      navigator.serviceWorker.addEventListener('message', (event) => {
        const { type, timestamp } = event.data || {};
        if (type === 'KEEP_ALIVE') {
          console.log('[App] Keep-alive do SW:', new Date(timestamp).toISOString());
        } else if (type === 'PONG') {
          console.log('[App] Pong do SW:', new Date(timestamp).toISOString());
        }
      });

    } catch (error) {
      console.error('[App] Erro ao registrar Service Workers:', error);
    }
  }
};

// Registra SWs após o carregamento da página
if (document.readyState === 'complete') {
  registerServiceWorkers();
} else {
  window.addEventListener('load', registerServiceWorkers);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
