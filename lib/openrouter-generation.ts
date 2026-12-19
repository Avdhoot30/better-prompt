import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { decisionSchema, validateDecision, type GenerationRequest, type GenerationResult } from './contracts';
import { GenerationError } from './generation-handler';
import { SYSTEM_INSTRUCTIONS } from './instructions';

export async function generateWithOpenRouter(request: GenerationRequest, key: string, model: string): Promise<GenerationResult> {
  const client = new OpenAI({ apiKey: key, baseURL: 'https://openrouter.ai/api/v1', maxRetries: 0, timeout: 25000 });
  try {
    const response = await client.chat.completions.create({
      model,
      messages: [{ role: 'system', content: SYSTEM_INSTRUCTIONS }, { role: 'user', content: JSON.stringify(request) }],
      max_tokens: request.preferences.depth === 'Detailed' ? 2200 : 1500,
      response_format: zodResponseFormat(decisionSchema, 'prompt_decision'),
      ...{ provider: { require_parameters: true }, reasoning: { enabled: false } },
    });
    const choice = response.choices[0];
    if (choice?.message?.refusal || choice?.finish_reason === 'content_filter') throw new GenerationError('REFUSAL', 'The AI could not help with this request. Try a different task.', 422);
    if (choice?.finish_reason !== 'stop' || !choice.message.content) throw new GenerationError('INCOMPLETE', 'The AI did not finish a usable response. Try a shorter request or use local guidance.');
    const result = validateDecision(JSON.parse(choice.message.content), request);
    return { ...result, source: 'openrouter', model: response.model || model, usage: { inputTokens: response.usage?.prompt_tokens || 0, outputTokens: response.usage?.completion_tokens || 0 } };
  } catch (error) {
    if (error instanceof GenerationError) throw error;
    if (error instanceof OpenAI.APIError) {
      if (error.status === 401 || error.status === 403) throw new GenerationError('CONFIGURATION', 'OpenRouter could not authorize this request. Check the server key and account permissions.', 503);
      if (error.status === 402) throw new GenerationError('PROVIDER_QUOTA', 'OpenRouter reports insufficient credits for this model. Choose a free model or check account limits.', 429);
      if (error.status === 429) throw new GenerationError('PROVIDER_LIMIT', 'OpenRouter rate limits were reached. Try later or use local guidance.', 429);
      if (error.status === 400 || error.status === 404) throw new GenerationError('MODEL_CONFIGURATION', 'The OpenRouter model or required structured output is unavailable. Check OPENROUTER_MODEL or use local guidance.', 503);
    }
    throw new GenerationError('PROVIDER', 'The AI provider is unavailable or returned an invalid response. Your idea is preserved. Try again or use local guidance.');
  }
}
