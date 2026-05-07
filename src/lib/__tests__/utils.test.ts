// Testes para utils (cn — class name merger)
// Roda com: npx tsx --test src/lib/__tests__/utils.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cn } from '../utils';

test('UT.1 combina classes simples', () => {
  assert.equal(cn('a', 'b'), 'a b');
});

test('UT.2 filtra falsies', () => {
  assert.equal(cn('a', false && 'b', null, undefined, 'c'), 'a c');
});

test('UT.3 tailwind merge resolve conflito p-2 vs p-4', () => {
  assert.equal(cn('p-2', 'p-4'), 'p-4');
});

test('UT.4 aceita objeto condicional', () => {
  assert.equal(cn('a', { b: true, c: false }), 'a b');
});

test('UT.5 aceita array', () => {
  assert.equal(cn(['a', 'b'], 'c'), 'a b c');
});

test('UT.6 sem args retorna string vazia', () => {
  assert.equal(cn(), '');
});

test('UT.7 deduplica via tailwind-merge (text-red vs text-blue)', () => {
  // tailwind-merge mantém apenas o último em conflito
  const r = cn('text-red-500', 'text-blue-500');
  assert.equal(r, 'text-blue-500');
});

test('UT.8 mantém classes não-conflitantes', () => {
  assert.equal(cn('flex', 'gap-2', 'p-4'), 'flex gap-2 p-4');
});
