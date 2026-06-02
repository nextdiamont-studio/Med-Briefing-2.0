/**
 * RecordingActiveBar.tsx
 *
 * Barra global (montada no Layout) que detecta uma gravação interrompida após
 * um reflash/reload do PWA. Como o PWA pode reabrir em qualquer rota (o
 * start_url do manifest é /dashboard), esta barra garante que o usuário veja o
 * alerta e seja levado à tela de Gravações para recuperar — não importa onde
 * tenha caído.
 *
 * Importante: um reload completo mata fisicamente o MediaRecorder, então NÃO é
 * possível "continuar" a captura. O que esta barra faz é encaminhar para a
 * recuperação do áudio já salvo (até o último flush).
 */

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, X } from 'lucide-react';
import { readActiveRecording } from '../hooks/useScalableRecorder';

const RECORDINGS_PATH = '/gravacoes';

export function RecordingActiveBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [marker, setMarker] = useState(() => readActiveRecording());
  const [dismissed, setDismissed] = useState(false);

  // Re-verifica o marcador a cada navegação (cobre o caso de ele ser limpo
  // após a recuperação na tela de Gravações).
  useEffect(() => {
    setMarker(readActiveRecording());
  }, [location.pathname]);

  // Não exibe na própria tela de Gravações (lá já existe o banner detalhado),
  // nem quando dispensada, nem quando não há marcador.
  if (!marker || dismissed || location.pathname === RECORDINGS_PATH) {
    return null;
  }

  const label = marker.patientName?.trim();

  return (
    <div className="fixed top-0 inset-x-0 z-[60] bg-amber-500 text-white shadow-lg">
      <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 flex-shrink-0" />
        <p className="text-sm font-medium flex-1 min-w-0 truncate">
          Gravação interrompida{label ? ` (${label})` : ''} — seu áudio foi salvo. Recupere agora.
        </p>
        <button
          onClick={() => navigate(RECORDINGS_PATH)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-amber-700 rounded-lg text-sm font-semibold hover:bg-amber-50 transition-colors flex-shrink-0"
        >
          Recuperar
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          onClick={() => setDismissed(true)}
          className="p-1 hover:bg-amber-600 rounded-lg transition-colors flex-shrink-0"
          aria-label="Dispensar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
