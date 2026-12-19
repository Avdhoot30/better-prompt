import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOpenRouterKey } from '../lib/check-openrouter-key';
import { checkOpenAIKey } from '../lib/check-openai-key';

test('OpenRouter diagnostic authenticates only at its own endpoint without generation or secret disclosure', async () => {
  const original = globalThis.fetch;
  const key = 'sk-or-test-placeholder';
  let calls = 0;
  try {
    globalThis.fetch = async (url, init) => {
      calls++;
      assert.equal(url, 'https://openrouter.ai/api/v1/key');
      assert.equal(init?.method, 'GET'); assert.equal(init?.body, undefined); assert.equal(init?.redirect, 'error');
      assert.equal(new Headers(init?.headers).get('Authorization'), `Bearer ${key}`);
      return Response.json({ data: { label: key, limit_remaining: 0 } });
    };
    const result = await checkOpenRouterKey(key);
    assert.equal(result.ok, true); assert.equal(result.code, 'AUTHENTICATED'); assert.match(result.message, /not been tested/); assert.doesNotMatch(JSON.stringify(result), /sk-or-test/); assert.equal(calls, 1);
    const wrong = await checkOpenAIKey(key); assert.equal(wrong.code, 'WRONG_PROVIDER'); assert.equal(calls, 1);
    const missing = await checkOpenRouterKey(undefined); assert.equal(missing.code, 'MISSING_KEY'); assert.equal(calls, 1);
    for (const [status, expected] of [[401, 'AUTHENTICATION'], [403, 'ACCESS'], [429, 'RATE_LIMIT'], [500, 'PROVIDER']] as const) {
      globalThis.fetch = async () => Response.json({ error: { message: key } }, { status });
      const failure = await checkOpenRouterKey(key); assert.equal(failure.code, expected); assert.doesNotMatch(JSON.stringify(failure), /sk-or-test/);
    }
    globalThis.fetch = async () => { throw new Error(key); };
    assert.equal((await checkOpenRouterKey(key)).code, 'CONNECTION');
  } finally { globalThis.fetch = original; }
});
