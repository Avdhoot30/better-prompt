import type { CheckResult } from './check-openai-key';

// Authentication-only endpoint: no model is invoked and no prompt is sent.
export async function checkOpenRouterKey(apiKey: string | undefined, timeoutMs = 15000): Promise<CheckResult> {
  if (!apiKey?.trim()) return { ok: false, code: 'MISSING_KEY', message: 'Add your OpenRouter key as OPENROUTER_API_KEY in .env.local.' };
  try {
    const response = await fetch('https://openrouter.ai/api/v1/key', {
      method: 'GET', headers: { Authorization: `Bearer ${apiKey.trim()}` },
      signal: AbortSignal.timeout(timeoutMs), redirect: 'error', cache: 'no-store',
    });
    if (response.status === 401) return { ok: false, code: 'AUTHENTICATION', message: 'OpenRouter rejected this key. Check that it is correct and active.' };
    if (response.status === 403) return { ok: false, code: 'ACCESS', message: 'OpenRouter denied access. Check key permissions and account restrictions.' };
    if (response.status === 429) return { ok: false, code: 'RATE_LIMIT', message: 'OpenRouter rate-limited the check. Wait briefly before trying again.' };
    if (!response.ok) return { ok: false, code: 'PROVIDER', message: 'OpenRouter could not complete the key check. Try later.' };
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object' || !('data' in body) || !body.data || typeof body.data !== 'object' || Array.isArray(body.data)) return { ok: false, code: 'RESPONSE', message: 'OpenRouter returned an unexpected key-check response.' };
    return { ok: true, code: 'AUTHENTICATED', message: 'OpenRouter accepted the key. Authentication works; model availability and generation quota have not been tested. No content was generated.' };
  } catch { return { ok: false, code: 'CONNECTION', message: 'Could not reach OpenRouter. Check the connection and service availability, then try again.' }; }
}
