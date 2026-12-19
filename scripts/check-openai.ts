import { checkOpenAIKey } from '../lib/check-openai-key';

async function main() {
  console.log('Checking OpenAI with one small generation (maximum 32 output tokens; no retries).');
  const result = await checkOpenAIKey(process.env.OPENAI_API_KEY, process.env.OPENAI_MODEL || 'gpt-6-luna');
  console.log(`${result.ok ? 'PASS' : 'FAIL'} [${result.code}] ${result.message}`);
  if (result.usage) console.log(`Tokens used: ${result.usage.inputTokens} input / ${result.usage.outputTokens} output.`);
  console.log('The key was not displayed. The app’s AI feature setting is unchanged.');
  if (!result.ok) process.exitCode = 1;
}
main().catch(() => { console.error('The diagnostic could not complete. Check local setup; no secret details were printed.'); process.exitCode = 1; });
