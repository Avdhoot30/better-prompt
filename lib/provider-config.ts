export function getProviderConfig(env: Record<string, string | undefined> = process.env) {
  const legacyKey = env.OPENAI_API_KEY?.trim();
  const routerKey = env.OPENROUTER_API_KEY?.trim() || (legacyKey?.startsWith('sk-or-') ? legacyKey : undefined);
  const provider = env.AI_PROVIDER?.trim() || (routerKey ? 'openrouter' : 'openai');
  if (provider !== 'openrouter' && provider !== 'openai') return null;
  const key = provider === 'openrouter' ? routerKey : legacyKey && !legacyKey.startsWith('sk-or-') ? legacyKey : undefined;
  return { provider, key, model: provider === 'openrouter' ? env.OPENROUTER_MODEL?.trim() || 'openrouter/free' : env.OPENAI_MODEL?.trim() || 'gpt-6-luna' } as const;
}
