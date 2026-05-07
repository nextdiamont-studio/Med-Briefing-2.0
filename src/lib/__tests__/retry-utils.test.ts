// Testes para retry-utils — módulo puro
// Roda com: npx tsx --test src/lib/__tests__/retry-utils.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withRetry, withRetryAndLog, makeRetryable } from '../retry-utils';

test('RT.1 sucesso na primeira tentativa não faz retry', async () => {
  let calls = 0;
  const r = await withRetry(async () => { calls++; return 'ok'; });
  assert.equal(r, 'ok');
  assert.equal(calls, 1);
});

test('RT.2 faz retry em falha e retorna em sucesso', async () => {
  let calls = 0;
  const r = await withRetry(
    async () => {
      calls++;
      if (calls < 3) throw new Error('network');
      return 'ok';
    },
    { baseDelay: 10 }
  );
  assert.equal(r, 'ok');
  assert.equal(calls, 3);
});

test('RT.3 lança após esgotar maxRetries', async () => {
  let calls = 0;
  await assert.rejects(() => withRetry(
    async () => {
      calls++;
      throw new Error('network');
    },
    { maxRetries: 2, baseDelay: 5 }
  ));
  assert.equal(calls, 3); // initial + 2 retries
});

test('RT.4 respeita shouldRetry retornando false', async () => {
  let calls = 0;
  await assert.rejects(() => withRetry(
    async () => {
      calls++;
      throw new Error('validation');
    },
    { shouldRetry: () => false, baseDelay: 5 }
  ));
  assert.equal(calls, 1);
});

test('RT.5 PONTO #7 — default shouldRetry tenta de novo em qualquer erro', async () => {
  let calls = 0;
  await assert.rejects(() => withRetry(
    async () => {
      calls++;
      throw new Error('erro de validação custom');
    },
    { maxRetries: 2, baseDelay: 5 }
  ));
  // Bug confirmado: tenta 3x mesmo sendo erro não-retryable
  assert.equal(calls, 3);
});

test('RT.6 exponential backoff cresce', async () => {
  const delays: number[] = [];
  let calls = 0;
  await assert.rejects(() => withRetry(
    async () => {
      calls++;
      throw new Error('x');
    },
    {
      maxRetries: 3,
      baseDelay: 100,
      onRetry: (_, __, delay) => delays.push(delay),
    }
  ));
  assert.equal(delays.length, 3);
  // delays[0] ~100, delays[1] ~200, delays[2] ~400 (sem contar jitter)
  assert.ok(delays[1] > delays[0], `delays[1]=${delays[1]} > delays[0]=${delays[0]}`);
  assert.ok(delays[2] > delays[1], `delays[2]=${delays[2]} > delays[1]=${delays[1]}`);
});

test('RT.7 respeita maxDelay', async () => {
  const delays: number[] = [];
  let calls = 0;
  await assert.rejects(() => withRetry(
    async () => {
      calls++;
      throw new Error('x');
    },
    {
      maxRetries: 5,
      baseDelay: 1000,
      maxDelay: 1500,
      onRetry: (_, __, delay) => delays.push(delay),
    }
  ));
  for (const d of delays) {
    assert.ok(d <= 1500, `delay ${d} excede maxDelay`);
  }
});

test('RT.8 onRetry recebe error, attempt, delay', async () => {
  const calls: Array<{ attempt: number; delay: number }> = [];
  await assert.rejects(() => withRetry(
    async () => { throw new Error('x'); },
    {
      maxRetries: 2,
      baseDelay: 10,
      onRetry: (_, attempt, delay) => calls.push({ attempt, delay }),
    }
  ));
  assert.equal(calls.length, 2);
  assert.equal(calls[0].attempt, 0);
  assert.equal(calls[1].attempt, 1);
});

test('RT.9 makeRetryable cria função reutilizável', async () => {
  let calls = 0;
  const flaky = makeRetryable(async (n: number) => {
    calls++;
    if (calls < 2) throw new Error('temp');
    return n * 2;
  }, { baseDelay: 5 });
  assert.equal(await flaky(5), 10);
});

test('RT.10 withRetryAndLog passa pelo onRetry passado', async () => {
  let myCalls = 0;
  await assert.rejects(() => withRetryAndLog(
    async () => { throw new Error('x'); },
    'TestOp',
    {
      maxRetries: 1,
      baseDelay: 5,
      onRetry: () => { myCalls++; },
    }
  ));
  assert.equal(myCalls, 1);
});

test('RT.11 propaga última exceção quando esgota tentativas', async () => {
  await assert.rejects(
    () => withRetry(
      async () => { throw new Error('última'); },
      { maxRetries: 1, baseDelay: 5 }
    ),
    /última/
  );
});

test('RT.12 maxRetries=0 não tenta de novo', async () => {
  let calls = 0;
  await assert.rejects(() => withRetry(
    async () => { calls++; throw new Error('x'); },
    { maxRetries: 0 }
  ));
  assert.equal(calls, 1);
});
