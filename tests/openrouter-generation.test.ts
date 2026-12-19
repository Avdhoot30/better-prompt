import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getProviderConfig } from '../lib/provider-config';
import { generateWithOpenRouter } from '../lib/openrouter-generation';
import { requestSchema } from '../lib/contracts';

test('provider selection recognizes OpenRouter keys and never routes them to OpenAI', () => {
  assert.equal(getProviderConfig({ OPENAI_API_KEY: 'sk-or-test' })?.provider, 'openrouter');
  assert.equal(getProviderConfig({ OPENAI_API_KEY: 'sk-or-test' })?.model, 'openrouter/free');
  assert.equal(getProviderConfig({ AI_PROVIDER: 'openai', OPENAI_API_KEY: 'sk-or-test' })?.key, undefined);
  assert.equal(getProviderConfig({ OPENROUTER_API_KEY: 'router-test', OPENROUTER_MODEL: 'test/model' })?.model, 'test/model');
  assert.equal(getProviderConfig({ OPENAI_API_KEY: 'openai-test' })?.provider, 'openai');
});

test('credentials pasted into a model setting are rejected without retaining them as model names', () => {
  const config = getProviderConfig({ OPENROUTER_API_KEY: 'correct-test-key', OPENROUTER_MODEL: 'sk-or-test-not-a-model' });
  assert.equal(config?.configurationError, 'MODEL'); assert.equal(config?.model, '');
  assert.equal(getProviderConfig({ OPENROUTER_API_KEY: 'correct-test-key', OPENROUTER_MODEL: 'invalid model name' })?.configurationError, 'MODEL');
});

test('OpenRouter uses its endpoint, schema, bounded output and parsed response', async () => {
  const original = globalThis.fetch;
  const decision = { status: 'ready', category: 'Code', intent: 'Write a Python palindrome checker.', prompt: 'Write a Python palindrome checker with examples and edge case tests.', questions: [], assumptions: [], improvements: ['Added edge cases'] };
  let calls = 0;
  try {
    globalThis.fetch = async (url, init) => {
      calls++;
      assert.equal(String(url), 'https://openrouter.ai/api/v1/chat/completions');
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, 'openrouter/free'); assert.equal(body.max_tokens, 1500);
      assert.equal(body.response_format.type, 'json_schema'); assert.equal(body.provider.require_parameters, true);
      assert.equal(body.reasoning.enabled, false); assert.equal(body.tools, undefined);
      return Response.json({ id: 'test', object: 'chat.completion', model: 'test/free-model', created: 1, choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(decision) } }], usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 } });
    };
    const result = await generateWithOpenRouter(requestSchema.parse({ idea: 'Python palindrome' }), 'test-secret', 'openrouter/free');
    assert.equal(result.source, 'openrouter'); assert.equal(result.model, 'test/free-model'); assert.equal(result.prompt, decision.prompt); assert.equal(calls, 1);
    assert.doesNotMatch(JSON.stringify(result), /test-secret/);
    for (const [status, code] of [[401, 'CONFIGURATION'], [402, 'PROVIDER_QUOTA'], [429, 'PROVIDER_LIMIT'], [404, 'MODEL_CONFIGURATION']] as const) {
      globalThis.fetch = async () => Response.json({ error: { message: 'test-secret' } }, { status });
      await assert.rejects(generateWithOpenRouter(requestSchema.parse({ idea: 'Python palindrome' }), 'test-secret', 'openrouter/free'), error => { assert.ok(error instanceof Error); assert.doesNotMatch(error.message, /test-secret/); assert.equal((error as { code?: string }).code, code); return true; });
    }
    globalThis.fetch = async () => Response.json({ choices: [{ finish_reason: 'stop', message: { content: 'invalid JSON' } }] });
    await assert.rejects(generateWithOpenRouter(requestSchema.parse({ idea: 'test' }), 'test-secret', 'openrouter/free'), /invalid response/);
  } finally { globalThis.fetch = original; }
});
