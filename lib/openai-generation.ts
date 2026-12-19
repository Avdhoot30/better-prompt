import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { decisionSchema, validateDecision, type GenerationRequest, type GenerationResult } from './contracts';
import { GenerationError } from './generation-handler';
import { SYSTEM_INSTRUCTIONS } from './instructions';

export async function generateWithOpenAI(request: GenerationRequest): Promise<GenerationResult> {
  const model = process.env.OPENAI_MODEL || 'gpt-6-luna';
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 0, timeout: 25000 });
  try {
    const response = await client.responses.parse({
      model,
      store: false,
      reasoning: { effort: 'none' },
      max_output_tokens: request.preferences.depth === 'Detailed' ? 2200 : 1500,
      instructions: SYSTEM_INSTRUCTIONS,
      input: JSON.stringify(request),
      text: { format: zodTextFormat(decisionSchema, 'prompt_decision') },
    });
    const refusal = response.output.some(item => item.type === 'message' && item.content.some(content => content.type === 'refusal'));
    if (refusal) throw new GenerationError('REFUSAL', 'The AI could not help with this request. Rephrase the task or choose a different request.', 422);
    if (response.status !== 'completed' || !response.output_parsed) throw new GenerationError('INCOMPLETE', 'The AI did not finish a usable response. Try a shorter request or use guided mode.');
    const result = validateDecision(response.output_parsed, request);
    return { ...result, source: 'openai', model, usage: { inputTokens: response.usage?.input_tokens || 0, outputTokens: response.usage?.output_tokens || 0 } };
  } catch (error) {
    if (error instanceof GenerationError) throw error;
    if (error instanceof OpenAI.APIError) {
      if (error.status === 401 || error.status === 403) throw new GenerationError('CONFIGURATION', 'The server could not authenticate with OpenAI. Check the server API key and project permissions.', 503);
      if (error.status === 429) {
        if (error.code === 'credit_balance_exhausted' || error.code === 'insufficient_quota') throw new GenerationError('PROVIDER_QUOTA', 'Your OpenAI project has no available API credits or quota. Check API billing and project limits. Guided mode is available in the meantime.', 429);
        throw new GenerationError('PROVIDER_LIMIT', 'OpenAI rate limits were reached. Wait briefly before trying again, or use guided mode.', 429);
      }
      if (error.status === 400 || error.status === 404) throw new GenerationError('MODEL_CONFIGURATION', 'The configured model or request settings are unavailable. Check OPENAI_MODEL and Responses API support.', 503);
    }
    throw new GenerationError('PROVIDER', 'OpenAI is unavailable or returned an invalid response. Your input is preserved; try again or use guided mode.');
  }
}
