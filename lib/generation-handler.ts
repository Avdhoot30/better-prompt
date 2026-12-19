import { requestSchema, validateDecision, type GenerationRequest, type GenerationResult } from './contracts';

type Generate = (request: GenerationRequest) => Promise<GenerationResult>;
export class GenerationError extends Error {
  constructor(public code: string, message: string, public status = 502) { super(message); }
}

// Per-process backstop for local development. A distributed quota is needed before public launch.
export function createGenerationHandler(generate: Generate, options: { configured: () => boolean; publicAccess: () => boolean; now?: () => number } ) {
  let windowStart = 0, minuteCount = 0, dayStart = 0, dayCount = 0;
  const now = options.now || Date.now;
  return async function handle(request: Request): Promise<Response> {
    const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    // Next.js may reconstruct request.url with its internal listening hostname.
    // Compare the browser Origin to the actual Host header, including port.
    const authority = request.headers.get('host') || url.host;
    if (origin && origin !== `${url.protocol}//${authority}`) return json({ error: 'Cross-origin generation is not allowed.', code: 'ORIGIN' }, 403);
    let host: string;
    try { host = new URL('http://' + authority).hostname; }
    catch { return json({ error: 'Invalid request host.', code: 'INPUT' }, 400); }
    if (!options.publicAccess() && !['localhost', '127.0.0.1', '[::1]'].includes(host)) return json({ error: 'Public AI generation is disabled until access controls are configured.', code: 'PRIVATE_PREVIEW' }, 403);
    if (!options.configured()) return json({ error: 'AI generation is not configured yet. Add the provider API key to .env.local, then restart the server. You can use guided mode now.', code: 'NOT_CONFIGURED' }, 503);
    if (Number(request.headers.get('content-length') || 0) > 40000) return json({ error: 'Request is too large.', code: 'INPUT' }, 413);
    // Bound streamed bodies too; Content-Length is not trusted.
    const reader = request.body?.getReader();
    if (!reader) return json({ error: 'Enter an idea to get started.', code: 'INPUT' }, 400);
    let size = 0;
    const chunks: Uint8Array[] = [];
    try {
      while (true) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > 40000) { await reader.cancel(); return json({ error: 'Request is too large.', code: 'INPUT' }, 413); } chunks.push(value); }
    } catch { return json({ error: 'Could not read this request.', code: 'INPUT' }, 400); }
    let payload: GenerationRequest;
    try { payload = requestSchema.parse(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
    catch { return json({ error: 'Check the idea, answers and preferences, then try again.', code: 'INPUT' }, 400); }
    const time = now();
    if (time - windowStart >= 60000) { windowStart = time; minuteCount = 0; }
    if (time - dayStart >= 86400000) { dayStart = time; dayCount = 0; }
    if (minuteCount >= 10 || dayCount >= 100) return json({ error: 'This preview has reached its generation limit. Please try later or use guided mode.', code: 'LIMIT' }, 429);
    minuteCount++; dayCount++;
    try {
      const result = await generate(payload);
      validateDecision(result, payload);
      return json(result);
    } catch (error) {
      if (error instanceof GenerationError) return json({ error: error.message, code: error.code }, error.status);
      return json({ error: 'The AI response could not be completed. Your idea is still here. Try again or use guided mode.', code: 'GENERATION' }, 502);
    }
  };
}
