// ============================================================================
// Controle de acesso por PLANO (Med Briefing Start vs. Completo)
// ----------------------------------------------------------------------------
// Fonte única da verdade sobre o que cada plano enxerga. Use `canAccess()`
// para gating de menu, rotas e seções. Toda a UI deve consultar este módulo
// em vez de checar `plan === 'start'` espalhado pelo código.
// ============================================================================

import type { UserPlan } from './types'

// Funcionalidades "gateáveis" da aplicação.
export type Feature =
  | 'dashboard'           // visão geral / métricas
  | 'gravacoes'           // gravação + transcrição
  | 'analises'            // análises de IA salvas
  | 'briefings'           // briefings SPIN
  | 'mapeamento-perfil'   // mapeamento de perfil (DISC)
  | 'pacientes'           // CRM de pacientes
  | 'relacionamento'      // relacionamento
  | 'plano-acompanhamento'// plano de acompanhamento
  | 'financeiro'          // financeiro
  | 'configuracoes'       // configurações
  | 'paciente-spin'       // aba SPIN dentro do painel do paciente
  | 'formularios'         // formulários públicos (tipo Typeform) → briefing
  | 'salvattori-ia'       // copiloto de vendas consultivas (chat IA)
  | 'calendario'          // agenda Google Calendar + fast link WhatsApp

// Features liberadas em cada plano.
// O plano 'start' = gestão + mapeamento de perfil (sem clínica de IA).
const FEATURES_BY_PLAN: Record<UserPlan, Feature[]> = {
  full: [
    'dashboard',
    'gravacoes',
    'analises',
    'briefings',
    'mapeamento-perfil',
    'pacientes',
    'relacionamento',
    'plano-acompanhamento',
    'financeiro',
    'configuracoes',
    'paciente-spin',
    'formularios',
    'salvattori-ia',
    'calendario',
  ],
  start: [
    'mapeamento-perfil',
    'pacientes',
    'relacionamento',
    'plano-acompanhamento',
    'financeiro',
    'configuracoes',
    'formularios', // habilitado no Start (ajuste aqui se quiser restringir o acesso por plano)
    'calendario', // agenda Google (ajuste aqui se quiser restringir por plano)
    // NÃO inclui: dashboard, gravacoes, analises, briefings, paciente-spin
  ],
}

/** Retorna true se o plano informado tem acesso à feature. */
export function canAccess(plan: UserPlan | undefined | null, feature: Feature): boolean {
  const p: UserPlan = plan ?? 'full'
  return FEATURES_BY_PLAN[p].includes(feature)
}

/** Rota inicial padrão de cada plano (para onde redirecionar após login). */
export function homeRouteFor(plan: UserPlan | undefined | null): string {
  const p: UserPlan = plan ?? 'full'
  return p === 'start' ? '/pacientes' : '/dashboard'
}

/** Rótulo amigável do plano (para badges/labels). */
export function planLabel(plan: UserPlan | undefined | null): string {
  return (plan ?? 'full') === 'start' ? 'Med Briefing Start' : 'Med Briefing Completo'
}
