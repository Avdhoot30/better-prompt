import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOpenAIKey } from '../lib/check-openai-key';

test('key diagnostic distinguishes success, authentication, quota and model errors without leaking secrets', async () => {
  const originalFetch = globalThis.fetch;
  const secret = 'test-key-that-must-not-appear';
  let calls = 0;
  try {
    globalThis.fetch = async () => { throw new Error('A missing key must not make a request'); };
    assert.equal((await checkOpenAIKey(undefined)).code, 'MISSING_KEY');
    globalThis.fetch = async (_url, init) => {
      calls++;
      const body = JSON.parse(String(init?.body));
      assert.equal(body.max_output_tokens, 32); assert.equal(body.store, false); assert.equal(body.tools, undefined);
      return Response.json({ id: 'resp_test', object: 'response', created_at: 1, status: 'completed', model: 'gpt-6-luna', output: [{ type: 'message', id: 'msg_test', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: 'OK', annotations: [] }] }], usage: { input_tokens: 10, output_tokens: 1, total_tokens: 11 } });
    };
    const result = await checkOpenAIKey(secret); assert.equal(result.ok, true); assert.equal(calls, 1); assert.equal(result.usage?.outputTokens, 1);
    for (const [status, code, expected] of [[401, 'invalid_api_key', 'AUTHENTICATION'], [403, 'access_denied', 'ACCESS'], [429, 'credit_balance_exhausted', 'QUOTA'], [429, 'insufficient_quota', 'QUOTA'], [429, 'rate_limit_exceeded', 'RATE_LIMIT'], [404, 'model_not_found', 'MODEL'], [400, 'invalid_parameter', 'SETTINGS']] as const) {
      const before: number = calls;
      globalThis.fetch = async () => { calls++; return Response.json({ error: { message: `Secret: ${secret}`, code, type: 'test_error' } }, { status }); };
      const failure = await checkOpenAIKey(secret);
      assert.equal(failure.code, expected); assert.equal(calls, before + 1); assert.doesNotMatch(JSON.stringify(failure), /test-key-that-must-not-appear/);
    }
    globalThis.fetch = async () => { throw new Error(secret); };
    const disconnected = await checkOpenAIKey(secret); assert.equal(disconnected.code, 'CONNECTION'); assert.doesNotMatch(JSON.stringify(disconnected), /test-key-that-must-not-appear/);
  } finally { globalThis.fetch = originalFetch; }
});
