import OpenAI from 'openai';

export type CheckResult = { ok: boolean; code: string; message: string; usage?: { inputTokens: number; outputTokens: number } };

// Terminal-only diagnostic. Never return the key or raw provider errors.
export async function checkOpenAIKey(apiKey: string | undefined, model = 'gpt-6-luna'): Promise<CheckResult> {
  if (!apiKey?.trim()) return { ok: false, code: 'MISSING_KEY', message: 'Add OPENAI_API_KEY to .env.local, then run this command again.' };
  if (apiKey.trim().startsWith('sk-or-')) return { ok: false, code: 'WRONG_PROVIDER', message: 'This is an OpenRouter key. Use OPENROUTER_API_KEY and npm run check:openrouter instead. No request was sent to OpenAI.' };
  try {
    const client = new OpenAI({ apiKey: apiKey.trim(), maxRetries: 0, timeout: 15000 });
    const response = await client.responses.create({ model, input: 'Reply with OK.', reasoning: { effort: 'none' }, max_output_tokens: 32, store: false });
    if (response.status !== 'completed' || !response.output_text?.trim()) return { ok: false, code: 'INCOMPLETE', message: 'OpenAI accepted the request but did not complete a text response. Check model settings; this does not mean the key is invalid.' };
    return { ok: true, code: 'CONNECTED', message: 'OpenAI accepted the key and completed a test generation.', usage: { inputTokens: response.usage?.input_tokens || 0, outputTokens: response.usage?.output_tokens || 0 } };
  } catch (error) {
    if (error instanceof OpenAI.APIError) {
      if (error.status === 401) return { ok: false, code: 'AUTHENTICATION', message: 'OpenAI rejected authentication. Check that the key is correct, active, and saved under OPENAI_API_KEY.' };
      if (error.status === 403) return { ok: false, code: 'ACCESS', message: 'OpenAI denied access. Check project permissions and API availability for this account.' };
      if (error.status === 429 && ['credit_balance_exhausted', 'insufficient_quota'].includes(error.code || '')) return { ok: false, code: 'QUOTA', message: 'OpenAI reports no available API credits or quota. Check API billing and project limits; this is different from an invalid key.' };
      if (error.status === 429) return { ok: false, code: 'RATE_LIMIT', message: 'OpenAI rate-limited the test. Wait briefly before trying again.' };
      if (error.status === 404) return { ok: false, code: 'MODEL', message: 'The configured OPENAI_MODEL is unavailable to this project. Check the model name and access.' };
      if (error.status === 400) return { ok: false, code: 'SETTINGS', message: 'OpenAI rejected the model or request settings. Use a Responses-compatible model supporting reasoning effort none.' };
    }
    return { ok: false, code: 'CONNECTION', message: 'Could not complete the connection to OpenAI. Check internet access and service availability, then try again.' };
  }
}
