import { checkOpenAIKey } from '../lib/check-openai-key';
import { checkOpenRouterKey } from '../lib/check-openrouter-key';

async function main() {
  const requested = process.argv.includes('--openrouter') ? 'openrouter' : undefined;
  const legacyKey = process.env.OPENAI_API_KEY?.trim();
  const routerKey = process.env.OPENROUTER_API_KEY?.trim() || (legacyKey?.startsWith('sk-or-') ? legacyKey : undefined);
  const provider = requested || (routerKey ? 'openrouter' : 'openai');
  console.log(provider === 'openrouter' ? 'Checking OpenRouter authentication only. No model generation request.' : 'Checking OpenAI with one small generation (maximum 32 output tokens; no retries).');
  if (provider === 'openrouter' && !process.env.OPENROUTER_API_KEY?.trim() && routerKey) console.log('OpenRouter key detected in the old variable. Move it to OPENROUTER_API_KEY in .env.local when convenient.');
  const result = provider === 'openrouter' ? await checkOpenRouterKey(routerKey) : await checkOpenAIKey(legacyKey, process.env.OPENAI_MODEL || 'gpt-6-luna');
  console.log(`${result.ok ? 'PASS' : 'FAIL'} [${result.code}] ${result.message}`);
  if (result.usage) console.log(`Tokens used: ${result.usage.inputTokens} input / ${result.usage.outputTokens} output.`);
  console.log('The key was not displayed. The app’s AI feature setting is unchanged.');
  if (!result.ok) process.exitCode = 1;
}
main().catch(() => { console.error('The diagnostic could not complete. No secret details were printed.'); process.exitCode = 1; });
