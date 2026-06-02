/**
 * Testes do FIX do BUG #1 (listener zumbi de visibilitychange).
 *
 * Antes do fix, os callbacks passados inline ao useBackgroundRecording recriavam
 * `handleVisibilityChange` a cada render. O addEventListener registrava a versão
 * antiga e o removeEventListener tentava remover a versão nova — deixando um
 * listener "zumbi" preso para sempre.
 *
 * O fix usa um handler estável (stableVisibilityHandler via useCallback([])) que
 * lê a versão atual de um ref. Assim, add e remove SEMPRE usam a mesma referência.
 *
 * Estes testes espionam document.add/removeEventListener('visibilitychange', ...)
 * e provam a simetria das referências — inclusive após re-render com novos callbacks.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBackgroundRecording } from '../useBackgroundRecording';

type Listener = EventListenerOrEventListenerObject;

describe('useBackgroundRecording — fix do listener zumbi (BUG #1)', () => {
  let addSpy: ReturnType<typeof vi.spyOn>;
  let removeSpy: ReturnType<typeof vi.spyOn>;
  const added: Listener[] = [];
  const removed: Listener[] = [];

  beforeEach(() => {
    added.length = 0;
    removed.length = 0;
    addSpy = vi.spyOn(document, 'addEventListener').mockImplementation(
      ((type: string, handler: Listener) => {
        if (type === 'visibilitychange') added.push(handler);
      }) as any
    );
    removeSpy = vi.spyOn(document, 'removeEventListener').mockImplementation(
      ((type: string, handler: Listener) => {
        if (type === 'visibilitychange') removed.push(handler);
      }) as any
    );
  });

  afterEach(() => {
    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it('start adiciona exatamente um listener de visibilitychange', async () => {
    const { result } = renderHook(() => useBackgroundRecording());

    await act(async () => {
      await result.current.startBackgroundProtection();
    });

    expect(added).toHaveLength(1);
  });

  it('stop remove a MESMA referência que foi adicionada (sem zumbi)', async () => {
    const { result } = renderHook(() => useBackgroundRecording());

    await act(async () => {
      await result.current.startBackgroundProtection();
    });
    act(() => {
      result.current.stopBackgroundProtection();
    });

    expect(added).toHaveLength(1);
    expect(removed).toHaveLength(1);
    // O ponto central do fix: a referência removida é idêntica à adicionada.
    expect(removed[0]).toBe(added[0]);
  });

  it('re-render com NOVOS callbacks mantém a simetria add/remove', async () => {
    // Este é o cenário que disparava o bug: callbacks inline mudando a cada render.
    const { result, rerender } = renderHook(
      ({ cb }: { cb: () => void }) =>
        useBackgroundRecording({ onBackgroundEnter: cb, onBackgroundExit: cb }),
      { initialProps: { cb: () => {} } }
    );

    await act(async () => {
      await result.current.startBackgroundProtection();
    });

    // Força re-render com callbacks DIFERENTES (nova referência de função).
    rerender({ cb: () => {} });
    rerender({ cb: () => {} });

    act(() => {
      result.current.stopBackgroundProtection();
    });

    // Mesmo com callbacks trocados entre start e stop, o handler estável garante
    // que a referência removida é a mesma adicionada — nada fica zumbi.
    expect(added).toHaveLength(1);
    expect(removed).toHaveLength(1);
    expect(removed[0]).toBe(added[0]);
  });

  it('ciclos start/stop repetidos não acumulam listeners', async () => {
    const { result } = renderHook(() => useBackgroundRecording());

    for (let i = 0; i < 3; i++) {
      await act(async () => {
        await result.current.startBackgroundProtection();
      });
      act(() => {
        result.current.stopBackgroundProtection();
      });
    }

    // 3 ciclos completos → 3 add e 3 remove, todos casados.
    expect(added).toHaveLength(3);
    expect(removed).toHaveLength(3);
    // Como o handler é estável, todas as referências são idênticas.
    added.forEach((h) => expect(h).toBe(added[0]));
    removed.forEach((h) => expect(h).toBe(added[0]));
  });
});
