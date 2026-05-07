// Testes para CircuitBreaker — módulo puro, sem deps de browser
// Roda com: npx tsx --test src/lib/__tests__/circuit-breaker.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CircuitBreaker, CircuitOpenError } from '../circuit-breaker';

test('CB.1 inicia em estado closed', () => {
  const cb = new CircuitBreaker();
  assert.equal(cb.getState(), 'closed');
});

test('CB.2 abre após failureThreshold falhas', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 3 });
  for (let i = 0; i < 3; i++) {
    await assert.rejects(() => cb.execute(async () => { throw new Error('boom'); }));
  }
  assert.equal(cb.getState(), 'open');
});

test('CB.3 rejeita imediatamente com CircuitOpenError quando aberto', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('boom'); }));
  await assert.rejects(
    () => cb.execute(async () => 'ok'),
    (e: any) => e instanceof CircuitOpenError
  );
});

test('CB.4 transiciona para half-open após resetTimeout', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1, resetTimeout: 50 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  assert.equal(cb.getState(), 'open');
  await new Promise(r => setTimeout(r, 70));
  assert.equal(cb.getState(), 'half-open');
});

test('CB.5 fecha após sucesso em half-open', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1, resetTimeout: 50 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  await new Promise(r => setTimeout(r, 70));
  await cb.execute(async () => 'ok');
  assert.equal(cb.getState(), 'closed');
});

test('CB.6 reabre se half-open recebe falha', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1, resetTimeout: 50 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  await new Promise(r => setTimeout(r, 70));
  await assert.rejects(() => cb.execute(async () => { throw new Error('y'); }));
  assert.equal(cb.getState(), 'open');
});

test('CB.7 janela de falhas remove falhas antigas', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 3, failureWindow: 50 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('1'); }));
  await assert.rejects(() => cb.execute(async () => { throw new Error('2'); }));
  await new Promise(r => setTimeout(r, 70));
  await assert.rejects(() => cb.execute(async () => { throw new Error('3'); }));
  assert.equal(cb.getStats().failures, 1);
});

test('CB.8 reset() limpa estado e contador', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  cb.reset();
  assert.equal(cb.getState(), 'closed');
  assert.equal(cb.getStats().failures, 0);
});

test('CB.9 falhas concorrentes em estado closed levam a estado consistente', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 3 });
  const f = () => cb.execute(async () => { throw new Error('boom'); });
  await Promise.all([
    f().catch(() => {}),
    f().catch(() => {}),
    f().catch(() => {}),
  ]);
  assert.equal(cb.getState(), 'open');
});

test('CB.10 CircuitOpenError carrega remainingResetTime', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1, resetTimeout: 1000 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  try {
    await cb.execute(async () => 'never');
    assert.fail('deveria ter lançado');
  } catch (e: any) {
    assert.ok(e instanceof CircuitOpenError);
    assert.ok(e.remainingResetTime > 0);
    assert.ok(e.remainingResetTime <= 1000);
  }
});

test('CB.11 onStateChange é chamado em transições', async () => {
  const transitions: Array<[string, string]> = [];
  const cb = new CircuitBreaker({
    failureThreshold: 1,
    resetTimeout: 30,
    onStateChange: (newState, prev) => transitions.push([prev, newState]),
  });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  await new Promise(r => setTimeout(r, 50));
  await cb.execute(async () => 'ok');
  assert.ok(transitions.length >= 2);
  assert.deepEqual(transitions[0], ['closed', 'open']);
});

test('CB.12 sucesso isolado em closed não muda estado', async () => {
  const cb = new CircuitBreaker();
  await cb.execute(async () => 'a');
  await cb.execute(async () => 'b');
  assert.equal(cb.getState(), 'closed');
});

test('CB.13 propaga erro original sem encapsular', async () => {
  const cb = new CircuitBreaker();
  const customError = new Error('mensagem específica');
  try {
    await cb.execute(async () => { throw customError; });
    assert.fail();
  } catch (e: any) {
    assert.equal(e, customError);
    assert.equal(e.message, 'mensagem específica');
  }
});
