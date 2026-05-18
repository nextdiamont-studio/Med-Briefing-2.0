// ============================================================================
// ModalPortal — renderiza children em document.body via createPortal
// ============================================================================
// Necessário porque o container .glass usa backdrop-filter, criando um novo
// "containing block" CSS. Isso faz com que `position: fixed` dentro dele
// fique preso ao container em vez da viewport — modais ficam tortos.
// Portal escapa pro <body>, garantindo que o modal cubra a tela inteira.
// ============================================================================

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

export function ModalPortal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    return () => setMounted(false)
  }, [])

  if (!mounted || typeof document === 'undefined') return null
  return createPortal(children, document.body)
}
