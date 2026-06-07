// ============================================================================
// date-utils — datas "date-only" (YYYY-MM-DD) à prova de fuso horário
// ----------------------------------------------------------------------------
// PROBLEMA: `new Date('2026-06-01')` é interpretado como UTC meia-noite. Em
// fusos negativos (ex.: BRT, UTC-3) os getters locais (getMonth/getDate/...)
// recuam para o dia anterior — o que fazia lançamentos do dia 1º "sumirem" da
// apuração do mês no Financeiro.
//
// REGRA: nunca passe uma string 'YYYY-MM-DD' direto para `new Date(...)` quando
// for LER dia/mês/ano ou EXIBIR. Use sempre estes helpers.
// ============================================================================

/** Converte um Date para 'YYYY-MM-DD' no fuso LOCAL (sem deslocar via UTC). */
export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Hoje no fuso LOCAL, em 'YYYY-MM-DD'. */
export function todayLocalISO(): string {
  return toLocalISO(new Date())
}

/** 'YYYY-MM-DD' → Date no fuso local (meio-dia, nunca cruza a fronteira do dia). */
export function parseLocalDate(dateStr: string): Date {
  return new Date(`${dateStr.slice(0, 10)}T12:00:00`)
}

/** [ano, mêsIndex0] de uma string 'YYYY-MM-DD', sem instanciar Date. */
export function yearMonthFromISO(dateStr: string): [number, number] {
  const [y, m] = dateStr.slice(0, 10).split('-').map(Number)
  return [y, m - 1]
}

/**
 * Formata para pt-BR sem deslocamento de fuso. Aceita tanto 'YYYY-MM-DD'
 * (date-only → parse local) quanto timestamp ISO completo (instante real).
 */
export function formatDateBR(
  dateStr: string | null | undefined,
  opts?: Intl.DateTimeFormatOptions
): string {
  if (!dateStr) return '—'
  const d = dateStr.length <= 10 ? parseLocalDate(dateStr) : new Date(dateStr)
  return d.toLocaleDateString('pt-BR', opts)
}
