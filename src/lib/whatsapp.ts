// ============================================================================
// whatsapp — geração de "fast link" (wa.me) e interpolação de templates
// ----------------------------------------------------------------------------
// Portado do Pré-Vendas System (utils/format.ts → whatsappHref). Genérico:
// recebe um telefone (qualquer formatação) + mensagem e devolve a URL wa.me.
// ============================================================================

/** Mantém só os dígitos de um telefone (remove +, espaços, traços, parênteses). */
export function onlyDigits(value?: string | null): string {
  return (value ?? '').replace(/\D/g, '')
}

/**
 * Monta o link de WhatsApp. Retorna null se não houver número válido.
 * Ex.: whatsappHref('+55 (11) 99888-1010', 'Olá') → https://wa.me/5511998881010?text=Ol%C3%A1
 */
export function whatsappHref(phone?: string | null, message?: string): string | null {
  const digits = onlyDigits(phone)
  if (!digits) return null
  const base = `https://wa.me/${digits}`
  return message ? `${base}?text=${encodeURIComponent(message)}` : base
}

/**
 * Interpola variáveis num template no formato {{chave}}.
 * Ex.: applyTemplate('Olá {{nome}}', { nome: 'Ana' }) → 'Olá Ana'
 */
export function applyTemplate(body: string, vars: Record<string, string>): string {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => vars[key] ?? '')
}
