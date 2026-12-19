import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultPreferences, requestSchema, validateDecision, type GenerationRequest, type GenerationResult } from '../lib/contracts';
import { generateLocally, detectCategory } from '../lib/local-generation';
import { createGenerationHandler, GenerationError } from '../lib/generation-handler';

const parse = (idea: string, extra = {}) => requestSchema.parse({ idea, ...extra });
const ready: GenerationResult = { status: 'ready', category: 'Writing', intent: 'Write a polite email.', prompt: 'Draft a polite email declining the meeting.', questions: [], assumptions: [], improvements: ['Clarified purpose'], source: 'openai' };
const question = { status: 'clarify', category: 'Code', intent: 'Write a palindrome checker.', prompt: '', questions: [{ id: 'language', question: 'Which language?', reason: 'Determines implementation', options: ['Python', 'JavaScript'] }], assumptions: [], improvements: [] };
function req(payload: unknown, origin = 'http://localhost:3000') { return new Request(origin + '/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', origin }, body: JSON.stringify(payload) }); }
const options = { configured: () => true, publicAccess: () => false };

test('rejects oversized, empty and invalid input before a paid request', async () => {
  let calls = 0;
  const handle = createGenerationHandler(async () => { calls++; return ready; }, options);
  for (const payload of [{ idea: '' }, { idea: 'x'.repeat(6001) }, { idea: 'hello', preferences: { tone: 'unknown' } }, { idea: 'hello', refinement: 'Shorter' }]) assert.equal((await handle(req(payload))).status, 400);
  assert.equal((await handle(req({ idea: 'x'.repeat(41000) }))).status, 413);
  assert.equal(calls, 0);
});

test('clear request uses exactly one provider call and returns private uncached response', async () => {
  let calls = 0;
  const handle = createGenerationHandler(async () => { calls++; return ready; }, options);
  const response = await handle(req({ idea: 'A polite email declining a meeting' }));
  assert.equal(response.status, 200); assert.equal(calls, 1); assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal((await response.json()).prompt, ready.prompt);
});

test('essential clarification and finalization pass answers in a second call', async () => {
  const requests: GenerationRequest[] = [];
  const handle = createGenerationHandler(async input => { requests.push(input); return input.finalize ? ready : { ...question, source: 'openai' } as GenerationResult; }, options);
  assert.equal((await handle(req({ idea: 'palindrome code' }))).status, 200);
  assert.equal((await handle(req({ idea: 'palindrome code', finalize: true, answers: [{ question: 'Which language?', answer: 'JavaScript' }] }))).status, 200);
  assert.equal(requests.length, 2); assert.equal(requests[1].answers[0].answer, 'JavaScript');
});

test('business validation rejects repeated questions, empty prompts and unexpected question rounds', () => {
  assert.throws(() => validateDecision({ ...ready, prompt: ' ' }, parse('hello')));
  assert.throws(() => validateDecision(question, parse('palindrome', { finalize: true })));
  assert.throws(() => validateDecision(question, parse('palindrome', { preferences: { clarification: 'Use reasonable assumptions' } })));
  assert.throws(() => validateDecision({ ...question, questions: [question.questions[0], question.questions[0]] }, parse('palindrome')));
});

test('provider failures are sanitized and never disclose secrets', async () => {
  const handle = createGenerationHandler(async () => { throw new Error('sk-secret-key'); }, options);
  const response = await handle(req({ idea: 'hello' }));
  assert.equal(response.status, 502); assert.doesNotMatch(await response.text(), /sk-secret/);
  const refusal = createGenerationHandler(async () => { throw new GenerationError('REFUSAL', 'Cannot help with this request.', 422); }, options);
  assert.equal((await refusal(req({ idea: 'hello' }))).status, 422);
});

test('missing key, cross-origin and public-host requests do not call the model', async () => {
  let calls = 0; const generate = async () => { calls++; return ready; };
  assert.equal((await createGenerationHandler(generate, { ...options, configured: () => false })(req({ idea: 'hello' }))).status, 503);
  assert.equal((await createGenerationHandler(generate, options)(req({ idea: 'hello' }, 'https://example.com'))).status, 403);
  const cross = req({ idea: 'hello' }); cross.headers.set('origin', 'https://evil.example');
  assert.equal((await createGenerationHandler(generate, options)(cross)).status, 403); assert.equal(calls, 0);
});

test('cost backstop limits requests before additional paid calls', async () => {
  let calls = 0; const handle = createGenerationHandler(async () => { calls++; return ready; }, { ...options, now: () => 100000 });
  for (let i = 0; i < 10; i++) assert.equal((await handle(req({ idea: 'hello' }))).status, 200);
  assert.equal((await handle(req({ idea: 'hello' }))).status, 429); assert.equal(calls, 10);
});

test('same-origin browser requests work when Next reconstructs an internal hostname', async () => {
  const handle = createGenerationHandler(async () => ready, options);
  const request = new Request('http://localhost:3001/api/generate', { method: 'POST', headers: { host: '127.0.0.1:3001', origin: 'http://127.0.0.1:3001' }, body: JSON.stringify({ idea: 'hello' }) });
  assert.equal((await handle(request)).status, 200);
});

test('offline palindrome asks a material question and enriches the algorithm without a UI', () => {
  const first = generateLocally(parse('palindrome code')); assert.equal(first.status, 'clarify'); assert.match(first.questions[0].question, /language/i);
  const final = generateLocally(parse('palindrome code', { finalize: true, answers: [{ question: first.questions[0].question, answer: 'JavaScript' }] }));
  assert.equal(final.status, 'ready'); assert.match(final.prompt, /JavaScript/); assert.match(final.prompt, /racecar/); assert.match(final.prompt, /empty/); assert.doesNotMatch(final.prompt, /responsive UI/);
});

test('saved code language avoids unnecessary offline clarification; explicit language takes precedence', () => {
  const result = generateLocally(parse('palindrome code', { preferences: { codeLanguage: 'Python' } })); assert.equal(result.status, 'ready');
  const explicit = generateLocally(parse('palindrome code in JavaScript', { preferences: { codeLanguage: 'Python' } }));
  assert.equal(explicit.status, 'ready'); assert.match(explicit.prompt, /language specified in the request/); assert.doesNotMatch(explicit.prompt, /Python/);
});

test('local fallback handles unfamiliar domains without falsely assuming writing', () => {
  assert.equal(detectCategory('Plan a balcony herb garden'), 'Anything');
  for (const idea of ['Write a short essay about rain', 'A photo of a red bicycle', 'A video of a sunrise', 'Compare solar panel technologies', 'Plan a balcony herb garden']) {
    const result = generateLocally(parse(idea, { finalize: true })); assert.equal(result.status, 'ready'); assert.ok(result.prompt.includes(idea)); assert.ok(result.assumptions.length);
  }
});

test('refinement passes the edited prompt intact to the provider', async () => {
  const edited = 'My edited prompt: use only standard libraries, and preserve this requirement.';
  const handle = createGenerationHandler(async input => { assert.equal(input.currentPrompt, edited); assert.equal(input.refinement, 'Shorter'); return ready; }, options);
  assert.equal((await handle(req({ idea: 'palindrome code', refinement: 'Shorter', currentPrompt: edited, finalize: true, preferences: defaultPreferences }))).status, 200);
});
