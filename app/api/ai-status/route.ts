import { createHealthHandler, checkProviderHealth } from '../../../lib/ai-health';
import { getProviderConfig } from '../../../lib/provider-config';
import { AI_GENERATION_ENABLED } from '../../../lib/features';

export const runtime = 'nodejs';
export const maxDuration = 15;
export const GET = createHealthHandler({ enabled: () => AI_GENERATION_ENABLED, config: getProviderConfig, check: checkProviderHealth });
