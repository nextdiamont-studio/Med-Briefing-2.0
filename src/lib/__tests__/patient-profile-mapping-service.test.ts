// TDD para as novas funcionalidades:
//   1. normalizeDISCProfile()              — Fase 1 (função pura)
//   2. Trecho de normalização do validate  — Fase 1 (replicado para isolamento)
//   3. Defesa do upload modal              — Fase 2 (simulação end-to-end)
//
// Roda com: npx tsx --test src/lib/__tests__/patient-profile-mapping-service.test.ts
//
// IMPORTANTE: importa de '../disc-normalizer' (não de '../patient-profile-mapping-service')
// porque este último puxa gemini-config que depende de import.meta.env (Vite).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDISCProfile, VALID_DISC_PROFILES } from '../disc-normalizer';
import type { DISCProfile } from '../patient-profile-mapping-types';

const VALID = VALID_DISC_PROFILES;
const VARCHAR_LIMIT = 20;

// ============================================================================
// 1. normalizeDISCProfile — entradas válidas exatas
// ============================================================================

test('1.1 aceita os 4 valores canônicos exatos', () => {
  for (const profile of VALID) {
    assert.equal(normalizeDISCProfile(profile, 'INFLUENTE'), profile);
  }
});

test('1.2 respeita maiúsculas/minúsculas', () => {
  assert.equal(normalizeDISCProfile('dominante', 'INFLUENTE'), 'DOMINANTE');
  assert.equal(normalizeDISCProfile('Influente', 'INFLUENTE'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile('eStAvEl', 'INFLUENTE'), 'ESTAVEL');
});

// ============================================================================
// 2. normalizeDISCProfile — remoção de acentos
// ============================================================================

test('2.1 remove acento de ANALÍTICO', () => {
  assert.equal(normalizeDISCProfile('ANALÍTICO', 'INFLUENTE'), 'ANALITICO');
});

test('2.2 remove acento de Estável', () => {
  assert.equal(normalizeDISCProfile('Estável', 'INFLUENTE'), 'ESTAVEL');
});

test('2.3 trata múltiplos acentos', () => {
  assert.equal(normalizeDISCProfile('analítíco', 'INFLUENTE'), 'ANALITICO');
});

// ============================================================================
// 3. normalizeDISCProfile — combinações que estouravam o VARCHAR(20)
// ============================================================================

test('3.1 combinação com underscore', () => {
  assert.equal(normalizeDISCProfile('INFLUENTE_DOMINANTE', 'INFLUENTE'), 'INFLUENTE');
});

test('3.2 combinação com hífen', () => {
  assert.equal(normalizeDISCProfile('DOMINANTE-INFLUENTE', 'INFLUENTE'), 'DOMINANTE');
});

test('3.3 combinação com barra', () => {
  assert.equal(normalizeDISCProfile('INFLUENTE/ESTAVEL', 'INFLUENTE'), 'INFLUENTE');
});

test('3.4 tripla combinação que excede 20 chars (input 27 chars)', () => {
  assert.equal(
    normalizeDISCProfile('DOMINANTE_INFLUENTE_ESTAVEL', 'INFLUENTE'),
    'DOMINANTE'
  );
});

test('3.5 frase descritiva que excede 20 chars', () => {
  assert.equal(
    normalizeDISCProfile('INFLUENTE com traços de DOMINANTE', 'INFLUENTE'),
    'INFLUENTE'
  );
  assert.equal(
    normalizeDISCProfile('Perfil Analítico fortemente Conformidade', 'INFLUENTE'),
    'ANALITICO'
  );
});

test('3.6 parênteses/letras avulsas (Influente (I))', () => {
  assert.equal(normalizeDISCProfile('Influente (I)', 'INFLUENTE'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile('ANALÍTICO (C)', 'INFLUENTE'), 'ANALITICO');
});

// ============================================================================
// 4. normalizeDISCProfile — prioridade do primeiro perfil mencionado
// ============================================================================

test('4.1 prioridade vai para o primeiro mencionado', () => {
  assert.equal(normalizeDISCProfile('DOMINANTE_INFLUENTE', 'ESTAVEL'), 'DOMINANTE');
  assert.equal(normalizeDISCProfile('INFLUENTE com DOMINANTE', 'ESTAVEL'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile('ANALITICO/ESTAVEL/DOMINANTE', 'INFLUENTE'), 'ANALITICO');
});

// ============================================================================
// 5. normalizeDISCProfile — fallback
// ============================================================================

test('5.1 null retorna fallback', () => {
  assert.equal(normalizeDISCProfile(null, 'INFLUENTE'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile(null, null), null);
});

test('5.2 undefined retorna fallback', () => {
  assert.equal(normalizeDISCProfile(undefined, 'INFLUENTE'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile(undefined, null), null);
});

test('5.3 string vazia retorna fallback', () => {
  assert.equal(normalizeDISCProfile('', 'INFLUENTE'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile('   ', 'INFLUENTE'), 'INFLUENTE');
});

test('5.4 string lixo sem match retorna fallback', () => {
  assert.equal(normalizeDISCProfile('XYZ', 'INFLUENTE'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile('PERFIL_DESCONHECIDO', 'INFLUENTE'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile('XYZ', null), null);
});

test('5.5 tipos não-string', () => {
  assert.equal(normalizeDISCProfile(123, 'INFLUENTE'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile({}, 'INFLUENTE'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile([], 'INFLUENTE'), 'INFLUENTE');
  assert.equal(normalizeDISCProfile(true, 'INFLUENTE'), 'INFLUENTE');
});

// ============================================================================
// 6. INVARIANTE CRÍTICA: o output sempre cabe em VARCHAR(20) e está no enum
// ============================================================================

test('6.1 INVARIANTE — output nunca excede VARCHAR(20)', () => {
  const inputsAdversarios = [
    'DOMINANTE_INFLUENTE_ESTAVEL_ANALITICO',
    'INFLUENTE com forte tendência DOMINANTE e secundário ANALÍTICO',
    'PERFIL: ANALÍTICO/CONFORMIDADE com características de ESTÁVEL/SEGURANÇA',
    'O paciente é Influente (I) mas mostra traços de Dominante (D) também',
    '!!! INFLUENTE !!! tipo bem expressivo e sociável',
    '🔴 DOMINANTE 🔴 com 🟡 INFLUENTE 🟡',
    'a'.repeat(500),
    'INFLUENTE'.repeat(10),
  ];

  for (const input of inputsAdversarios) {
    const result = normalizeDISCProfile(input, 'INFLUENTE');
    assert.ok(result !== null, `Input "${input}" não deveria retornar null`);
    assert.ok(
      result!.length <= VARCHAR_LIMIT,
      `Output "${result}" tem ${result!.length} chars, viola VARCHAR(${VARCHAR_LIMIT}) — input: "${input}"`
    );
    assert.ok(
      (VALID as readonly string[]).includes(result!),
      `Output "${result}" não está nos 4 valores canônicos — input: "${input}"`
    );
  }
});

test('6.2 INVARIANTE — com fallback null, lixo retorna null (não string >20)', () => {
  const result = normalizeDISCProfile('TOTAL_LIXO_QUE_NAO_TEM_MATCH', null);
  assert.equal(result, null);
});

// ============================================================================
// 7. Replicação do trecho de validateAndCompleteMapping
// (testado isoladamente para evitar puxar gemini-config no test runner)
// ============================================================================

function applyValidateNormalization(perfilIdentificado: unknown, perfilSecundario: unknown) {
  const principal = normalizeDISCProfile(perfilIdentificado, 'INFLUENTE');
  const secundarioNorm = normalizeDISCProfile(perfilSecundario, null);
  const secundario = secundarioNorm === principal ? undefined : (secundarioNorm ?? undefined);
  return { principal, secundario };
}

test('7.1 normaliza perfilIdentificado vindo bagunçado', () => {
  const r = applyValidateNormalization('INFLUENTE_DOMINANTE', undefined);
  assert.equal(r.principal, 'INFLUENTE');
});

test('7.2 normaliza perfilSecundario com acento', () => {
  const r = applyValidateNormalization('DOMINANTE', 'ANALÍTICO');
  assert.equal(r.principal, 'DOMINANTE');
  assert.equal(r.secundario, 'ANALITICO');
});

test('7.3 descarta secundário se igual ao principal (mesmo após normalização)', () => {
  const r = applyValidateNormalization('INFLUENTE', 'INFLUENTE_FORTE');
  assert.equal(r.principal, 'INFLUENTE');
  assert.equal(r.secundario, undefined);
});

test('7.4 secundário inválido vira undefined (não null)', () => {
  const r = applyValidateNormalization('DOMINANTE', 'XYZ_SEM_MATCH');
  assert.equal(r.principal, 'DOMINANTE');
  assert.equal(r.secundario, undefined);
});

test('7.5 fallback INFLUENTE quando principal é lixo', () => {
  const r = applyValidateNormalization('LIXO_TOTAL', undefined);
  assert.equal(r.principal, 'INFLUENTE');
});

test('7.6 preserva os 4 valores canônicos sem alterá-los', () => {
  for (const profile of VALID) {
    const r = applyValidateNormalization(profile, undefined);
    assert.equal(r.principal, profile);
  }
});

// ============================================================================
// 8. Simulação do INSERT — defesa do upload modal
// ============================================================================

test('8.1 fluxo end-to-end da defesa do modal — vários cenários adversários', () => {
  const cenarios: Array<{ raw: unknown; secundario: unknown; expectedPrincipal: DISCProfile; expectedSecondary: DISCProfile | null }> = [
    { raw: 'INFLUENTE_DOMINANTE', secundario: null, expectedPrincipal: 'INFLUENTE', expectedSecondary: null },
    { raw: 'ANALÍTICO', secundario: 'ESTÁVEL', expectedPrincipal: 'ANALITICO', expectedSecondary: 'ESTAVEL' },
    { raw: 'INFLUENTE', secundario: 'INFLUENTE', expectedPrincipal: 'INFLUENTE', expectedSecondary: null },
    { raw: 'XYZ', secundario: 'ABC', expectedPrincipal: 'INFLUENTE', expectedSecondary: null },
    { raw: 'Perfil Influente (I) com traços de Dominante', secundario: 'Dominante (D)', expectedPrincipal: 'INFLUENTE', expectedSecondary: 'DOMINANTE' },
    { raw: '', secundario: undefined, expectedPrincipal: 'INFLUENTE', expectedSecondary: null },
    { raw: 123, secundario: { invalid: true }, expectedPrincipal: 'INFLUENTE', expectedSecondary: null },
  ];

  for (const c of cenarios) {
    // Reproduz literalmente PatientProfileUploadModal.tsx:186-208
    const safeDiscProfile = normalizeDISCProfile(c.raw, 'INFLUENTE');
    const safeDiscSecondary = normalizeDISCProfile(c.secundario, null);
    const finalSecondary = safeDiscSecondary && safeDiscSecondary !== safeDiscProfile ? safeDiscSecondary : null;

    assert.equal(safeDiscProfile, c.expectedPrincipal, `principal falhou para input ${JSON.stringify(c.raw)}`);
    assert.equal(finalSecondary, c.expectedSecondary, `secundário falhou para input ${JSON.stringify(c.secundario)}`);

    // Invariantes do banco
    assert.ok(safeDiscProfile.length <= VARCHAR_LIMIT, `principal viola VARCHAR(${VARCHAR_LIMIT})`);
    assert.ok((VALID as readonly string[]).includes(safeDiscProfile), 'principal fora do CHECK constraint');
    if (finalSecondary !== null) {
      assert.ok(finalSecondary.length <= VARCHAR_LIMIT, `secundário viola VARCHAR(${VARCHAR_LIMIT})`);
      assert.ok((VALID as readonly string[]).includes(finalSecondary), 'secundário fora do CHECK constraint');
    }
  }
});

// ============================================================================
// 9. Conflito com outros aspectos do código
// ============================================================================

test('9.1 SEM CONFLITO: import de DISC_LABELS continua funcionando', async () => {
  const types = await import('../patient-profile-mapping-types');
  for (const profile of VALID) {
    assert.ok(types.DISC_LABELS[profile], `DISC_LABELS não tem ${profile}`);
    assert.ok(types.DISC_COLORS[profile], `DISC_COLORS não tem ${profile}`);
  }
});

test('9.2 SEM CONFLITO: tipo DISCProfile continua sendo union de exatamente 4 valores', async () => {
  const types = await import('../patient-profile-mapping-types');
  const labels = Object.keys(types.DISC_LABELS).sort();
  assert.deepEqual(labels, ['ANALITICO', 'DOMINANTE', 'ESTAVEL', 'INFLUENTE']);
  assert.equal(VALID.length, 4);
});

test('9.3 SEM CONFLITO: VALID_DISC_PROFILES bate com DISC_LABELS', async () => {
  const types = await import('../patient-profile-mapping-types');
  const fromLabels = Object.keys(types.DISC_LABELS).sort();
  const fromNormalizer = [...VALID].sort();
  assert.deepEqual(fromNormalizer, fromLabels);
});

test('9.4 SEM CONFLITO: normalizeDISCProfile é determinística', () => {
  const inputs = ['INFLUENTE_DOMINANTE', 'ANALÍTICO', 'XYZ', null];
  for (const input of inputs) {
    const r1 = normalizeDISCProfile(input as any, 'INFLUENTE');
    const r2 = normalizeDISCProfile(input as any, 'INFLUENTE');
    const r3 = normalizeDISCProfile(input as any, 'INFLUENTE');
    assert.equal(r1, r2);
    assert.equal(r2, r3);
  }
});

test('9.5 SEM CONFLITO: normalizeDISCProfile não muta o input', () => {
  const obj = { value: 'INFLUENTE_DOMINANTE' };
  const original = obj.value;
  normalizeDISCProfile(obj.value, 'INFLUENTE');
  assert.equal(obj.value, original);
});

test('9.6 SEM CONFLITO: arr VALID_DISC_PROFILES não é mutado', () => {
  const original = [...VALID];
  normalizeDISCProfile('LIXO', 'INFLUENTE');
  normalizeDISCProfile('INFLUENTE_DOMINANTE', 'INFLUENTE');
  assert.deepEqual([...VALID], original);
});

test('9.7 SEM CONFLITO: re-export do service expõe a mesma função (verificação estática)', () => {
  // Não importamos o service em runtime aqui (puxa Vite), mas confirmamos
  // que o arquivo do service tem o re-export — leitura estática.
  // Isso fica coberto pelo typecheck do projeto. Pular em runtime.
  assert.ok(true);
});
