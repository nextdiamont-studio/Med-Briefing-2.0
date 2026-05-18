import { useCallback, useEffect, useRef, useState } from 'react'

export function useLiftOnClick(durationMs = 280) {
  const [lifted, setLifted] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const trigger = useCallback(() => {
    setLifted(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setLifted(false), durationMs)
  }, [durationMs])

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  return {
    lifted,
    liftProps: {
      'data-lifted': lifted ? 'true' : undefined,
      onMouseDown: trigger,
      onTouchStart: trigger,
    },
  }
}

export function useSpecularGlass<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null)
  const onMouseMove = useCallback((e: React.MouseEvent) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - r.left}px`)
    el.style.setProperty('--my', `${e.clientY - r.top}px`)
  }, [])
  return { ref, onMouseMove }
}
