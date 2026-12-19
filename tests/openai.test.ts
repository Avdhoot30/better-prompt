import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestSchema } from '../lib/contracts';
import { generateWithOpenAI } from '../lib/openai-generation';

test('OpenAI SDK request uses bounded structured output and parses a provider response', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.OPENAI_API_KEY;
  const originalModel = process.env.OPENAI_MODEL;
  process.env.OPENAI_API_KEY = 'test-placeholder-not-a-real-key';
  process.env.OPENAI_MODEL = 'gpt-6-luna';
  let calls = 0;
  const decision = { status: 'ready', category: 'Code', intent: 'Check palindromes in Python.', prompt: 'Write a Python palindrome checker with examples and tests.', questions: [], assumptions: [], improvements: ['Defined inputs and edge cases.'] };
  globalThis.fetch = async (_url, init) => {
    calls++;
    const body = JSON.parse(String(init?.body));
    assert.equal(body.store, false); assert.equal(body.max_output_tokens, 1500); assert.equal(body.reasoning.effort, 'none');
    assert.equal(body.text.format.type, 'json_schema'); assert.equal(body.text.format.strict, true);
    assert.equal(JSON.parse(body.input).idea, 'Python palindrome code');
    assert.equal(body.tools, undefined);
    return Response.json({ id: 'resp_test', object: 'response', created_at: 1, status: 'completed', model: 'gpt-6-luna', output: [{ type: 'message', id: 'msg_test', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: JSON.stringify(decision), annotations: [] }] }], usage: { input_tokens: 100, output_tokens: 50, total_tokens: 150 } });
  };
  try {
    const response = await generateWithOpenAI(requestSchema.parse({ idea: 'Python palindrome code' }));
    assert.equal(response.source, 'openai'); assert.equal(response.prompt, decision.prompt); assert.equal(response.usage?.inputTokens, 100); assert.equal(calls, 1);
    assert.doesNotMatch(JSON.stringify(response), /test-placeholder/);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = originalKey;
    if (originalModel === undefined) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = originalModel;
  }
});

test('OpenAI authentication failures have no retry and expose no provider detail', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-placeholder-not-a-real-key';
  let calls = 0;
  globalThis.fetch = async () => { calls++; return Response.json({ error: { message: 'Invalid secret: sk-provider-detail', type: 'invalid_request_error', code: 'invalid_api_key' } }, { status: 401 }); };
  try {
    await assert.rejects(generateWithOpenAI(requestSchema.parse({ idea: 'Write an email' })), error => { assert.ok(error instanceof Error); assert.doesNotMatch(error.message, /sk-provider/); assert.match(error.message, /authenticate/); return true; });
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = originalKey;
  }
});

test('exhausted credits are distinguished from temporary rate limits', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-placeholder-not-a-real-key';
  try {
    for (const code of ['credit_balance_exhausted', 'insufficient_quota', 'rate_limit_exceeded']) {
      globalThis.fetch = async () => Response.json({ error: { message: 'Provider detail', code, type: 'insufficient_quota' } }, { status: 429 });
      await assert.rejects(generateWithOpenAI(requestSchema.parse({ idea: 'Write an email' })), error => {
        assert.ok(error instanceof Error);
        if (code === 'rate_limit_exceeded') assert.match(error.message, /Wait briefly/);
        else assert.match(error.message, /no available API credits or quota/);
        return true;
      });
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = originalKey;
  }
});
