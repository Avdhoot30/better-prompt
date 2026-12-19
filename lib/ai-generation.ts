import { type GenerationRequest } from './contracts';
import { getProviderConfig } from './provider-config';
import { generateWithOpenAI } from './openai-generation';
import { generateWithOpenRouter } from './openrouter-generation';
import { GenerationError } from './generation-handler';

export async function generateWithAI(request: GenerationRequest) {
  const config = getProviderConfig();
  if (!config?.key) throw new GenerationError('CONFIGURATION', 'Configure the provider API key on the server, or use local guidance.', 503);
  if (config.configurationError) throw new GenerationError('MODEL_CONFIGURATION', 'The server model setting is invalid. Use a model name, not an API key.', 503);
  return config.provider === 'openrouter' ? generateWithOpenRouter(request, config.key, config.model) : generateWithOpenAI(request);
}
