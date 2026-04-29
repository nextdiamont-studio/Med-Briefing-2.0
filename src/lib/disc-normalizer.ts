// Normalização de perfil DISC vindo da IA.
// Isolado em arquivo próprio para permitir teste sem dependências de Vite/browser.

import type { DISCProfile } from './patient-profile-mapping-types';

export const VALID_DISC_PROFILES: DISCProfile[] = ['DOMINANTE', 'INFLUENTE', 'ESTAVEL', 'ANALITICO'];

/**
 * Normaliza qualquer string vinda da IA para um valor DISC canônico.
 * Garante que o valor caberá em VARCHAR(20) e respeitará o CHECK constraint.
 *
 * Estratégia:
 * 1. Remove acentos (ANALÍTICO → ANALITICO)
 * 2. Converte para uppercase
 * 3. Procura match por substring dos 4 valores canônicos
 * 4. Se houver múltiplos matches, vence o que aparece primeiro
 * 5. Se nada bater, retorna o fallback
 */
export function normalizeDISCProfile<T extends DISCProfile | null>(
  rawValue: unknown,
  fallback: T
): DISCProfile | T {
  if (rawValue === null || rawValue === undefined) return fallback;

  const str = String(rawValue).trim();
  if (str.length === 0) return fallback;

  const normalized = str
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase();

  if ((VALID_DISC_PROFILES as string[]).includes(normalized)) {
    return normalized as DISCProfile;
  }

  let bestMatch: { profile: DISCProfile; index: number } | null = null;
  for (const profile of VALID_DISC_PROFILES) {
    const idx = normalized.indexOf(profile);
    if (idx !== -1 && (bestMatch === null || idx < bestMatch.index)) {
      bestMatch = { profile, index: idx };
    }
  }

  if (bestMatch) {
    if (str !== bestMatch.profile) {
      console.warn('[DISC] Valor normalizado:', {
        original: rawValue,
        normalizado: bestMatch.profile,
      });
    }
    return bestMatch.profile;
  }

  console.warn('[DISC] Valor inválido, usando fallback:', {
    original: rawValue,
    fallback,
  });
  return fallback;
}
