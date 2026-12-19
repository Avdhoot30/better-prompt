export type ProviderConfig = { provider: 'openrouter' | 'openai'; key: string | undefined; model: string; configurationError?: 'MODEL' };

export function getProviderConfig(env: Record<string, string | undefined> = process.env): ProviderConfig | null {
  const legacyKey = env.OPENAI_API_KEY?.trim();
  const routerKey = env.OPENROUTER_API_KEY?.trim() || (legacyKey?.startsWith('sk-or-') ? legacyKey : undefined);
  const provider = env.AI_PROVIDER?.trim() || (routerKey ? 'openrouter' : 'openai');
  if (provider !== 'openrouter' && provider !== 'openai') return null;
  const key = provider === 'openrouter' ? routerKey : legacyKey && !legacyKey.startsWith('sk-or-') ? legacyKey : undefined;
  const model = provider === 'openrouter' ? env.OPENROUTER_MODEL?.trim() || 'openrouter/free' : env.OPENAI_MODEL?.trim() || 'gpt-6-luna';
  const invalidModel = /^sk-/i.test(model) || model === key || !/^[a-zA-Z0-9][a-zA-Z0-9._:/@-]{0,199}$/.test(model) || (provider === 'openrouter' && !model.includes('/'));
  // Never pass a mistakenly pasted credential as a model identifier or echo it.
  return { provider, key, model: invalidModel ? '' : model, ...(invalidModel ? { configurationError: 'MODEL' as const } : {}) };
}
