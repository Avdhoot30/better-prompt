import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getToolHandoff } from '../lib/tool-handoff';

test('copy and open is the default, keeping prompt contents out of destination URLs', () => {
  for (const target of ['ChatGPT','Claude','Gemini','Midjourney']) {
    const link = getToolHandoff(target, 'Private example prompt');
    assert.ok(link); assert.equal(link.mode,'clipboard'); assert.equal(new URL(link.url).protocol,'https:'); assert.equal(new URL(link.url).search,'');
  }
});
test('optional prompt links encode the exact edited text without interpreting URL characters', () => {
  const prompt = 'Edited: café & नमस्ते?\nUse #tags and a+b = c.';
  for (const target of ['ChatGPT','Claude']) {
    const link=getToolHandoff(target,prompt,true);assert.ok(link);assert.equal(link.mode,'prompt-link');assert.equal(new URL(link.url).searchParams.get('q'),prompt);
  }
});
test('unsupported, empty, unsafe and lengthy handoffs have safe fallbacks', () => {
  assert.equal(getToolHandoff('javascript:alert(1)','hello'),null);
  assert.equal(getToolHandoff('Other','hello'),null);assert.equal(getToolHandoff('Any AI tool','hello'),null);assert.equal(getToolHandoff('Claude','  '),null);
  assert.equal(getToolHandoff('Gemini','hello',true)?.mode,'clipboard');assert.equal(getToolHandoff('Midjourney','hello',true)?.mode,'clipboard');
  const long=getToolHandoff('Claude','x'.repeat(2000),true);assert.equal(long?.mode,'clipboard');assert.equal(long?.tooLong,true);assert.equal(long?.url,'https://claude.ai/new');
});
