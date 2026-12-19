import { createGenerationHandler } from '../../../lib/generation-handler';
import { generateWithAI } from '../../../lib/ai-generation';
import { getProviderConfig } from '../../../lib/provider-config';
import { AI_GENERATION_ENABLED } from '../../../lib/features';

export const runtime = 'nodejs';
export const maxDuration = 30;
const handleGeneration = createGenerationHandler(generateWithAI, {
  configured: () => !!getProviderConfig()?.key,
  publicAccess: () => process.env.ALLOW_PUBLIC_GENERATION === 'true',
});

export async function POST(request: Request) {
  if (!AI_GENERATION_ENABLED) return Response.json({ error: 'This feature is not available.', code: 'UNAVAILABLE' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return handleGeneration(request);
}
