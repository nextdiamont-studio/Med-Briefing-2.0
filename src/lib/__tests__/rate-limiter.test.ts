// Testes para RateLimiter — módulo puro
// Roda com: npx tsx --test src/lib/__tests__/rate-limiter.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RateLimiter, withRateLimit } from '../rate-limiter';

test('RL.1 respeita maxConcurrent=1 (serializa)', async () => {
  const rl = new RateLimiter(1, 0);
  const log: string[] = [];
  await Promise.all([
    rl.execute(async () => {
      log.push('A start');
      await new Promise(r => setTimeout(r, 30));
      log.push('A end');
    }),
    rl.execute(async () => {
      log.push('B start');
      await new Promise(r => setTimeout(r, 30));
      log.push('B end');
    }),
  ]);
  assert.deepEqual(log, ['A start', 'A end', 'B start', 'B end']);
});

test('RL.2 respeita minInterval entre execuções', async () => {
  const rl = new RateLimiter(1, 100);
  const t0 = Date.now();
  await rl.execute(async () => 'a');
  await rl.execute(async () => 'b');
  const elapsed = Date.now() - t0;
  assert.ok(elapsed >= 100, `Esperava >=100ms, got ${elapsed}ms`);
});

test('RL.3 prioridade alta executa antes', async () => {
  const rl = new RateLimiter(1, 0);
  const order: string[] = [];

  // Lança A primeiro com priority 0 (deve executar imediatamente)
  const pA = rl.execute(async () => {
    order.push('A');
    await new Promise(r => setTimeout(r, 30));
  }, 0);
  // Aguarda A pegar slot
  await new Promise(r => setTimeout(r, 5));
  // Lança B (priority 5) e C (priority 1)
  const pB = rl.execute(async () => { order.push('B'); }, 5);
  const pC = rl.execute(async () => { order.push('C'); }, 1);

  await Promise.all([pA, pB, pC]);
  // A já estava executando; depois de A, B (priority 5) deve vir antes de C (priority 1)
  assert.equal(order[0], 'A');
  assert.deepEqual(order.slice(1), ['B', 'C']);
});

test('RL.4 clear() rejeita pendentes mas não cancela em execução', async () => {
  const rl = new RateLimiter(1, 0);
  const inExec = rl.execute(async () => {
    await new Promise(r => setTimeout(r, 100));
    return 'finished';
  });
  // Aguarda o em-execução pegar slot
  await new Promise(r => setTimeout(r, 5));
  const pending = rl.execute(async () => 'never').catch(e => e.message);
  rl.clear();
  assert.equal(await pending, 'Rate limiter queue cleared');
  assert.equal(await inExec, 'finished');
});

test('RL.5 queueLength e activeCount refletem estado', async () => {
  const rl = new RateLimiter(1, 0);
  const p1 = rl.execute(async () => {
    await new Promise(r => setTimeout(r, 50));
  });
  await new Promise(r => setTimeout(r, 5));
  assert.equal(rl.activeCount, 1);

  const p2 = rl.execute(async () => 'b');
  assert.equal(rl.queueLength, 1);

  await Promise.all([p1, p2]);
  assert.equal(rl.activeCount, 0);
  assert.equal(rl.queueLength, 0);
});

test('RL.6 withRateLimit retorna função que respeita limites', async () => {
  const rl = new RateLimiter(1, 50);
  const fn = withRateLimit(rl, async (x: number) => x * 2);
  const t0 = Date.now();
  const results = await Promise.all([fn(1), fn(2), fn(3)]);
  const elapsed = Date.now() - t0;
  assert.deepEqual(results, [2, 4, 6]);
  assert.ok(elapsed >= 100, `Esperava >=100ms, got ${elapsed}ms`);
});

test('RL.7 propaga erro da função', async () => {
  const rl = new RateLimiter(2, 0);
  await assert.rejects(
    () => rl.execute(async () => { throw new Error('falhou'); }),
    /falhou/
  );
});

test('RL.8 maxConcurrent=2 permite 2 simultâneas', async () => {
  const rl = new RateLimiter(2, 0);
  let concurrent = 0;
  let maxConcurrent = 0;

  const tasks = Array.from({ length: 4 }, () =>
    rl.execute(async () => {
      concurrent++;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      await new Promise(r => setTimeout(r, 30));
      concurrent--;
    })
  );
  await Promise.all(tasks);
  assert.equal(maxConcurrent, 2);
});
