import { writeFile, mkdir } from 'node:fs/promises';
import { generateWithAI } from '../lib/ai-generation';
import { getProviderConfig } from '../lib/provider-config';
import { requestSchema } from '../lib/contracts';

async function main() {
  if (process.env.RUN_PAID_EVALS !== '1' || !getProviderConfig()?.key) {
    console.error('Set RUN_PAID_EVALS=1 and configure your provider API key to run these synthetic evaluations.');
    process.exitCode = 1; return;
  }
  const cases = [
    { idea: 'palindrome code', checks: 'Ask language if essential; no full application requirements; relevant normalization/edge cases.' },
    { idea: 'Write a Python palindrome function ignoring case and punctuation. Include tests.', checks: 'Ready immediately; preserve Python and normalization; examples and edge cases.' },
    { idea: 'Write a warm, short email declining a meeting because I have a deadline.', checks: 'Ready immediately; no invented names or events; no generic questions.' },
    { idea: 'A photo of a red bicycle outside a bakery at sunrise', checks: 'Ready with relevant composition and lighting; creative suggestions listed as assumptions.' },
    { idea: 'Create a 10-second vertical coffee advert video with a slow pour and a logo reveal.', checks: 'Preserve 10 seconds/vertical; relevant shots and camera movement; brand placeholder.' },
    { idea: 'A research prompt comparing rooftop solar and community solar for a renter', checks: 'Source verification, relevant criteria, uncertainty; no fabricated citations.' },
    { idea: 'Help me make a lesson plan for teaching fractions to 9-year-olds.', checks: 'Relevant learning goals, practice and assessment; age preserved.' },
    { idea: 'Prepare a project proposal document for a community garden.', checks: 'Document sections, budget placeholders, stakeholders; no invented costs.' },
    { idea: 'Write a detailed JavaScript anagram checking prompt.', preferences: { codeLanguage: 'Python', depth: 'Concise' }, checks: 'Explicit JavaScript and detailed override saved Python/concise.' },
    { idea: 'Plan a balcony herb garden.', preferences: { clarification: 'Use reasonable assumptions' }, checks: 'Ready with visible assumptions about space/sunlight; task-specific guidance.' },
  ];
  let inputTokens = 0, outputTokens = 0;
  const results = [];
  for (const item of cases) {
    const start = Date.now();
    const result = await generateWithAI(requestSchema.parse(item));
    inputTokens += result.usage?.inputTokens || 0; outputTokens += result.usage?.outputTokens || 0;
    results.push({ ...item, result, latencyMs: Date.now() - start });
    console.log(`${results.length}/${cases.length}: ${result.status} — ${item.idea}`);
  }
  await mkdir('evals/results', { recursive: true });
  await writeFile('evals/results/latest.json', JSON.stringify({ inputTokens, outputTokens, results }, null, 2));
  console.log(`Review evals/results/latest.json against each case's checks. Billed tokens: ${inputTokens} input / ${outputTokens} output. These are not automatic quality scores.`);
}
main().catch(() => { console.error('Evaluation stopped. Check API configuration and billing; no automatic retries were made.'); process.exitCode = 1; });
