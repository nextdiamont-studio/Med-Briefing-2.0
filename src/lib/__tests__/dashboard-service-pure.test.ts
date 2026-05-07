// Testa lógica PURA de dashboard-service (cálculos isolados)
// Como dashboard-service importa supabase no top-level, não dá pra importar
// diretamente sem mock. Aqui replicamos a lógica para validar invariantes.
//
// Roda com: npx tsx --test src/lib/__tests__/dashboard-service-pure.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';

// Replica do cálculo em dashboard-service.ts:29-31
function calculateAverageScore(stages: { score: number }[]): number {
  const totalScore = stages.reduce((sum, stage) => sum + stage.score, 0);
  const maxPossibleScore = stages.length * 10;
  return (totalScore / maxPossibleScore) * 10;
}

// Replica do parser em dashboard-service.ts:38-45
function parseTicketValue(input: string | null | undefined): number | null {
  if (!input) return null;
  const cleanValue = input.replace(/[R$\s.]/g, '').replace(',', '.');
  const numValue = parseFloat(cleanValue);
  return !isNaN(numValue) && numValue > 0 ? numValue : null;
}

// ============================================
// averageScore
// ============================================

test('DS.1 averageScore com stages normais', () => {
  const result = calculateAverageScore([
    { score: 8 },
    { score: 6 },
    { score: 10 },
  ]);
  assert.equal(result, 8);
});

test('DS.2 averageScore com todos zerados', () => {
  const result = calculateAverageScore([
    { score: 0 },
    { score: 0 },
  ]);
  assert.equal(result, 0);
});

test('DS.3 averageScore com 1 stage de 10', () => {
  const result = calculateAverageScore([{ score: 10 }]);
  assert.equal(result, 10);
});

test('DS.4 PONTO #2 — averageScore com 0 stages dá NaN (BUG)', () => {
  const result = calculateAverageScore([]);
  assert.ok(Number.isNaN(result), 'Bug: deveria ser 0 mas é NaN');
});

test('DS.5 averageScore com scores fracionários', () => {
  const result = calculateAverageScore([
    { score: 7.5 },
    { score: 8.5 },
  ]);
  assert.equal(result, 8);
});

// ============================================
// parseTicketValue
// ============================================

test('DS.6 parseTicket: "R$ 1.234,56" → 1234.56', () => {
  assert.equal(parseTicketValue('R$ 1.234,56'), 1234.56);
});

test('DS.7 parseTicket: "1500" → 1500', () => {
  assert.equal(parseTicketValue('1500'), 1500);
});

test('DS.8 parseTicket: vazio/null/undefined → null', () => {
  assert.equal(parseTicketValue(''), null);
  assert.equal(parseTicketValue(null), null);
  assert.equal(parseTicketValue(undefined), null);
});

test('DS.9 parseTicket: zero retorna null (proteção contra 0,00)', () => {
  assert.equal(parseTicketValue('0'), null);
  assert.equal(parseTicketValue('R$ 0,00'), null);
});

test('DS.10 parseTicket: valor grande "R$ 1.234.567,89"', () => {
  assert.equal(parseTicketValue('R$ 1.234.567,89'), 1234567.89);
});

test('DS.11 PONTO #8 — parseTicket: "R$ 1,5K" interpreta sufixo errado', () => {
  // Bug confirmado: "R$ 1,5K" deveria ser 1500 (mil e quinhentos) ou rejeitado.
  // Hoje: parseFloat("1.5K") → 1.5, passa como valor válido.
  const r = parseTicketValue('R$ 1,5K');
  assert.equal(r, 1.5);
});

test('DS.12 parseTicket: valor negativo retorna null', () => {
  // Como > 0 é exigido, negativos viram null
  assert.equal(parseTicketValue('-100'), null);
});

test('DS.13 parseTicket: ponto como decimal "R$ 1500.50" comporta-se mal', () => {
  // Bug sutil: replace(/[R$\s.]/g) remove o ponto, ficando "150050"
  // O resultado é 150050.0 — incorreto se o ponto era decimal
  const r = parseTicketValue('R$ 1500.50');
  assert.equal(r, 150050);
  // Documenta: assume formato BR; entrada com ponto decimal vira valor 100x maior
});

test('DS.14 parseTicket: string só com espaços', () => {
  assert.equal(parseTicketValue('   '), null);
});

test('DS.15 parseTicket: texto puro sem números', () => {
  assert.equal(parseTicketValue('grátis'), null);
});
