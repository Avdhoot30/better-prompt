import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkProviderHealth, createHealthHandler, type AIHealth } from '../lib/ai-health';

const connected: AIHealth = { status: 'connected', message: 'Connection verified, generation not tested.', checkedAt: '2026-12-19T00:00:00Z', generationVerified: false };
const config = { provider: 'openrouter', key: 'test-secret', model: 'openrouter/free' } as const;

test('startup checks authenticate and inspect model metadata without generation or leaking key details', async () => {
  const original = globalThis.fetch;
  const urls: string[] = [];
  try {
    globalThis.fetch = async (url, init) => {
      urls.push(String(url)); assert.equal(init?.body, undefined);
      if (String(url).endsWith('/key')) return Response.json({ data: { label: 'test-secret' } });
      return Response.json({ data: [{ id: 'openrouter/free', supported_parameters: ['response_format'] }] });
    };
    const result = await checkProviderHealth(config);
    assert.equal(result.status, 'connected'); assert.equal(result.generationVerified, false);
    assert.doesNotMatch(JSON.stringify(result), /test-secret/);
    assert.deepEqual(urls, ['https://openrouter.ai/api/v1/key', 'https://openrouter.ai/api/v1/models']);
    globalThis.fetch = async () => Response.json({ error: { message: 'test-secret' } }, { status: 401 });
    const invalid = await checkProviderHealth(config); assert.equal(invalid.status, 'unavailable'); assert.doesNotMatch(JSON.stringify(invalid), /test-secret/);
    globalThis.fetch = async url => String(url).endsWith('/key') ? Response.json({ data: {} }) : Response.json({ data: [] });
    assert.equal((await checkProviderHealth(config)).status, 'unavailable');
  } finally { globalThis.fetch = original; }
});

test('status endpoint caches successful checks, deduplicates concurrent requests and invalidates on configuration change', async () => {
  let calls = 0, time = 100000;
  let current: {provider:'openrouter';key:string;model:string} = { ...config };
  const handle = createHealthHandler({ enabled: () => true, config: () => current, now: () => time, check: async () => { calls++; await Promise.resolve(); return connected; } });
  const request = () => new Request('http://localhost/api/ai-status');
  const responses = await Promise.all([handle(request()), handle(request())]);
  assert.equal(calls, 1); assert.equal(responses[0].headers.get('cache-control'), 'no-store');
  await handle(request()); assert.equal(calls, 1);
  time += 61000; await handle(request()); assert.equal(calls, 2);
  current = { ...config, key: 'changed' }; await handle(request()); assert.equal(calls, 3);
  assert.doesNotMatch(JSON.stringify(await responses[0].json()), /test-secret|changed/);
});

test('disabled, unconfigured and cross-origin checks do not contact the provider', async () => {
  let calls = 0; const check = async () => { calls++; return connected; };
  const request = () => new Request('http://localhost/api/ai-status');
  const disabled = createHealthHandler({ enabled: () => false, config: () => config, check });
  assert.equal((await (await disabled(request())).json()).status, 'disabled');
  const missing = createHealthHandler({ enabled: () => true, config: () => null, check });
  assert.equal((await (await missing(request())).json()).status, 'unavailable');
  const cross = new Request('http://localhost/api/ai-status', { headers: { origin: 'https://other.example' } });
  assert.equal((await missing(cross)).status, 403); assert.equal(calls, 0);
});

test('invalid model configuration is diagnosed before sending any provider request', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('Unexpected provider call'); };
  try {
    const status = await checkProviderHealth({ ...config, model: '', configurationError: 'MODEL' });
    assert.equal(status.status, 'unavailable'); assert.match(status.message, /model setting is invalid/); assert.equal(calls, 0);
  } finally { globalThis.fetch = original; }
});
