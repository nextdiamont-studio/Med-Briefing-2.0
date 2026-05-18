// ============================================================================
// Testes DOM — useLiftOnClick
// ============================================================================
// Hook que adiciona efeito "mockup flutuante" (lift) ao clicar em um card.
// Testa: ciclo lift→unlift, timer customizado, cleanup, e o hook useSpecularGlass.
// ============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useLiftOnClick, useSpecularGlass } from '../useLiftOnClick'

describe('useLiftOnClick', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('estado inicial: lifted = false', () => {
    const { result } = renderHook(() => useLiftOnClick())
    expect(result.current.lifted).toBe(false)
    expect(result.current.liftProps['data-lifted']).toBeUndefined()
  })

  it('onMouseDown ativa lift', () => {
    const { result } = renderHook(() => useLiftOnClick())
    act(() => {
      result.current.liftProps.onMouseDown()
    })
    expect(result.current.lifted).toBe(true)
    expect(result.current.liftProps['data-lifted']).toBe('true')
  })

  it('lift volta a false após o timeout default (280ms)', () => {
    const { result } = renderHook(() => useLiftOnClick())
    act(() => {
      result.current.liftProps.onMouseDown()
    })
    expect(result.current.lifted).toBe(true)
    act(() => {
      vi.advanceTimersByTime(280)
    })
    expect(result.current.lifted).toBe(false)
  })

  it('respeita duração customizada', () => {
    const { result } = renderHook(() => useLiftOnClick(500))
    act(() => {
      result.current.liftProps.onMouseDown()
    })
    act(() => {
      vi.advanceTimersByTime(280)
    })
    expect(result.current.lifted).toBe(true)
    act(() => {
      vi.advanceTimersByTime(220)
    })
    expect(result.current.lifted).toBe(false)
  })

  it('cliques sucessivos resetam o timer (não acumulam)', () => {
    const { result } = renderHook(() => useLiftOnClick(300))
    act(() => {
      result.current.liftProps.onMouseDown()
    })
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(result.current.lifted).toBe(true)
    act(() => {
      result.current.liftProps.onMouseDown() // reset
    })
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(result.current.lifted).toBe(true) // ainda lifted (timer reiniciou)
    act(() => {
      vi.advanceTimersByTime(150)
    })
    expect(result.current.lifted).toBe(false)
  })

  it('onTouchStart também ativa o lift', () => {
    const { result } = renderHook(() => useLiftOnClick())
    act(() => {
      result.current.liftProps.onTouchStart()
    })
    expect(result.current.lifted).toBe(true)
  })

  it('cleanup ao desmontar: não emite warning de state em unmounted component', () => {
    const { result, unmount } = renderHook(() => useLiftOnClick())
    act(() => {
      result.current.liftProps.onMouseDown()
    })
    unmount()
    // Avança o timer DEPOIS do unmount — não deve crashar nem warnar
    act(() => {
      vi.advanceTimersByTime(500)
    })
  })
})

describe('useSpecularGlass', () => {
  it('retorna ref e onMouseMove', () => {
    const { result } = renderHook(() => useSpecularGlass<HTMLDivElement>())
    expect(result.current.ref).toBeDefined()
    expect(typeof result.current.onMouseMove).toBe('function')
  })

  it('onMouseMove sem ref atribuída não crasha', () => {
    const { result } = renderHook(() => useSpecularGlass<HTMLDivElement>())
    expect(() => {
      result.current.onMouseMove({ clientX: 10, clientY: 20 } as any)
    }).not.toThrow()
  })

  it('onMouseMove com ref atualiza CSS vars --mx/--my', () => {
    const { result } = renderHook(() => useSpecularGlass<HTMLDivElement>())
    const el = document.createElement('div')
    document.body.appendChild(el)
    // getBoundingClientRect mock
    el.getBoundingClientRect = () => ({
      left: 100, top: 50, right: 200, bottom: 150, width: 100, height: 100, x: 100, y: 50,
      toJSON: () => ({}),
    })
    // Atribui o ref manualmente (renderHook não monta DOM real)
    ;(result.current.ref as any).current = el

    result.current.onMouseMove({ clientX: 150, clientY: 100 } as any)

    expect(el.style.getPropertyValue('--mx')).toBe('50px')
    expect(el.style.getPropertyValue('--my')).toBe('50px')

    document.body.removeChild(el)
  })
})
