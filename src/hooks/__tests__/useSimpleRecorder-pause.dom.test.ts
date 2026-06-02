/**
 * Testes do FIX do BUG #2 (timer com closure stale + pausedDurationRef ignorado).
 *
 * Antes do fix:
 *   - O setInterval lia `isPaused` (estado React) capturado no closure inicial,
 *     que ficava preso em `false` — o cronômetro continuava contando durante a pausa.
 *   - pauseRecording/resumeRecording nunca atualizavam pausedDurationRef, então o
 *     tempo pausado era somado à duração final.
 *
 * O fix usa isPausedRef (sem closure stale) e acumula pausedDurationRef via
 * pauseStartRef ao retomar.
 *
 * Usa MediaRecorder mock do dom-setup + fake timers (que também mockam Date.now).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSimpleRecorder } from '../useSimpleRecorder';

describe('useSimpleRecorder — fix de timer/pausa (BUG #2)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // getUserMedia não existe no jsdom — mock retorna stream fake.
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: vi.fn() }],
        }),
      },
    });
    // jsdom não implementa matchMedia — usado por isRunningAsPWA() no start.
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function startRec(result: { current: ReturnType<typeof useSimpleRecorder> }) {
    await act(async () => {
      await result.current.startRecording();
    });
  }

  it('conta a duração normalmente enquanto grava', async () => {
    const { result } = renderHook(() => useSimpleRecorder());
    await startRec(result);

    // DIAGNÓSTICO: garantir que a gravação realmente iniciou
    expect(result.current.error).toBeNull();
    expect(result.current.isRecording).toBe(true);

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(result.current.duration).toBe(3);
    expect(result.current.recordingTime).toBe(3); // alias
  });

  it('NÃO conta o tempo enquanto pausado (corrige closure stale)', async () => {
    const { result } = renderHook(() => useSimpleRecorder());
    await startRec(result);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.duration).toBe(3);

    // Pausa e deixa "passar" 5 segundos
    act(() => {
      result.current.pauseRecording();
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    // Continua em 3s — o tempo pausado não foi contado.
    expect(result.current.duration).toBe(3);
    expect(result.current.isPaused).toBe(true);
  });

  it('ao retomar, desconta o tempo pausado da duração (corrige pausedDurationRef)', async () => {
    const { result } = renderHook(() => useSimpleRecorder());
    await startRec(result);

    // grava 3s
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    // pausa por 2s
    act(() => {
      result.current.pauseRecording();
    });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    // retoma e grava mais 2s
    act(() => {
      result.current.resumeRecording();
    });
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    // Tempo real gravado = 3s + 2s = 5s (os 2s de pausa NÃO entram).
    expect(result.current.duration).toBe(5);
    expect(result.current.isPaused).toBe(false);
  });

  it('múltiplas pausas acumulam corretamente o tempo descontado', async () => {
    const { result } = renderHook(() => useSimpleRecorder());
    await startRec(result);

    // grava 2s
    act(() => vi.advanceTimersByTime(2000));
    // pausa 3s
    act(() => result.current.pauseRecording());
    act(() => vi.advanceTimersByTime(3000));
    // retoma, grava 2s
    act(() => result.current.resumeRecording());
    act(() => vi.advanceTimersByTime(2000));
    // pausa de novo 4s
    act(() => result.current.pauseRecording());
    act(() => vi.advanceTimersByTime(4000));
    // retoma, grava 1s
    act(() => result.current.resumeRecording());
    act(() => vi.advanceTimersByTime(1000));

    // Gravado = 2 + 2 + 1 = 5s. Pausado (3+4=7s) descontado.
    expect(result.current.duration).toBe(5);
  });

  it('discardRecording reseta o estado de pausa', async () => {
    const { result } = renderHook(() => useSimpleRecorder());
    await startRec(result);

    act(() => result.current.pauseRecording());
    expect(result.current.isPaused).toBe(true);

    act(() => result.current.discardRecording());

    expect(result.current.isPaused).toBe(false);
    expect(result.current.isRecording).toBe(false);
    expect(result.current.duration).toBe(0);
  });
});
