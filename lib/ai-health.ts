import OpenAI from 'openai';
import { checkOpenRouterKey } from './check-openrouter-key';
import { getProviderConfig } from './provider-config';

export type AIHealth = { status: 'connected' | 'unavailable' | 'disabled'; message: string; checkedAt: string; generationVerified: false };
type Config = NonNullable<ReturnType<typeof getProviderConfig>>;
const result = (status: AIHealth['status'], message: string): AIHealth => ({ status, message, checkedAt: new Date().toISOString(), generationVerified: false });

export async function checkProviderHealth(config: Config): Promise<AIHealth> {
  if (config.configurationError) return result('unavailable', 'The model setting is invalid. Set OPENROUTER_MODEL to a model name such as openrouter/free; keep the key only in OPENROUTER_API_KEY.');
  if (!config.key) return result('unavailable', 'The AI connection is not configured. Local guidance is available.');
  try {
    if (config.provider === 'openrouter') {
      const auth = await checkOpenRouterKey(config.key, 5000);
      if (!auth.ok) return result('unavailable', auth.code === 'AUTHENTICATION' || auth.code === 'ACCESS' ? 'The AI service could not authorize the connection. Local guidance is available.' : 'The AI service could not be reached or is temporarily limited. Local guidance is available.');
      const response = await fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(5000), redirect: 'error', cache: 'no-store' });
      if (!response.ok) return result('unavailable', 'Model availability could not be checked. You can retry the connection check.');
      const body = await response.json() as { data?: { id?: string; supported_parameters?: string[] }[] };
      const model = Array.isArray(body.data) ? body.data.find(item => item.id === config.model) : undefined;
      if (!model) return result('unavailable', 'The selected AI model is currently unavailable. Local guidance is available.');
      if (!model.supported_parameters?.some(parameter => parameter === 'response_format' || parameter === 'structured_outputs')) return result('unavailable', 'The selected model does not advertise the structured output this app needs. Local guidance is available.');
    } else {
      const client = new OpenAI({ apiKey: config.key, maxRetries: 0, timeout: 5000 });
      await client.models.retrieve(config.model);
    }
    return result('connected', 'Connection and model access checked. Generation is verified when you create a prompt; provider capacity and quota can still change.');
  } catch { return result('unavailable', 'The AI connection could not be verified. Local guidance is available.'); }
}

export function createHealthHandler(options: { enabled: () => boolean; config: () => ReturnType<typeof getProviderConfig>; check: (config: Config) => Promise<AIHealth>; now?: () => number }) {
  let cache: { key: string; expires: number; value: AIHealth } | undefined;
  let pending: { key: string; promise: Promise<AIHealth> } | undefined;
  const now = options.now || Date.now;
  return async (request: Request) => {
    const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
    const url = new URL(request.url);
    const host = request.headers.get('host') || url.host;
    if (request.headers.get('origin') && request.headers.get('origin') !== `${url.protocol}//${host}`) return json(result('unavailable', 'Connection check is not available from this origin.'), 403);
    // No credentials, model settings or provider response bodies are returned.
    if (!options.enabled()) return json(result('disabled', 'AI is paused. Local guidance is available.'));
    const config = options.config();
    if (!config?.key) return json(result('unavailable', 'The AI connection is not configured. Local guidance is available.'));
    const key = `${config.provider}\0${config.model}\0${config.key}`;
    if (cache?.key === key && cache.expires > now()) return json(cache.value);
    if (pending?.key === key) return json(await pending.promise);
    const promise = options.check(config).catch(() => result('unavailable', 'The AI connection could not be verified. Local guidance is available.'));
    const current = { key, promise }; pending = current;
    const value = await promise;
    if (pending === current) { cache = { key, value, expires: now() + (value.status === 'connected' ? 60000 : 15000) }; pending = undefined; }
    return json(value);
  };
}
