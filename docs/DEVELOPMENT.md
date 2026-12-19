# Development and secure OpenAI setup

## Current preview mode

### Open a prompt in its target tool

The result page includes an **Open with** selector and **Copy & open** action for ChatGPT, Claude, Gemini and Midjourney. It uses the edited prompt, attempts clipboard copying on the user click, and opens the selected site's fixed HTTPS destination in a new tab with `noopener noreferrer`. It does not call an AI API or automatically control the destination website. Clipboard denial is reported with a manual-copy alternative. Choosing a tool also updates the user's preference, respecting temporary overrides.

The selector and destination button sit beside **Copy prompt** directly below the editable prompt; **Save prompt** is in the prompt toolbar. On narrow screens, Copy and the selector stay side by side while the open button spans the next row.

ChatGPT and Claude have a **Try a direct prompt link** mode using their reported `q` query parameter. It is checked by default at the user's request, includes text in the URL/history, depends on the destination's current behavior and sign-in state, and may start a ChatGPT conversation automatically. Users can uncheck it for clipboard-only handoff. It is not a guaranteed paste integration. Encoded links above 1,800 characters fall back to clipboard without truncating the prompt. Gemini and Midjourney use copy/open because no supported universal prefill integration was verified. Other tools can use the existing Copy prompt action.

Keep model identifiers and credentials separate: `OPENROUTER_MODEL=openrouter/free`, while the actual key goes only into sensitive `OPENROUTER_API_KEY`. Model configuration is validated before provider calls; credential-looking values are rejected without being echoed or sent as model names.

### Startup status and generation feedback

The top-bar indicator calls `/api/ai-status` when the app mounts and reconnects. It verifies provider authentication and model metadata without generating content. Server checks are deduplicated and cached for 60 seconds on success (15 seconds on failure); responses are private to the browser with `Cache-Control: no-store`. Keys and raw provider metadata never reach the browser. A connection check cannot guarantee later generation quota/capacity. The label changes from **AI connected** to **AI ready** only after a real generation succeeds; a failed generation immediately shows an unavailable indicator. Click the indicator to inspect the reason or retry. Offline users see a separate offline state.

Generation displays a decorative animated spark with rotating encouragement, cancellation, and a local-guidance alternative after a short wait. It does not simulate percentage progress or claim to know the provider's internal processing stages. Reduced-motion preferences are honored. Choosing local guidance or cancelling discards the pending client response; it may not stop already-started provider processing.

AI is now ENABLED at the user's request. The generation endpoint selects OpenRouter when `OPENROUTER_API_KEY` is configured, or recognizes an `sk-or-` key in the legacy `OPENAI_API_KEY` field. The existing user key authenticated and completed a real structured generation through OpenRouter. `OPENROUTER_MODEL` defaults to `openrouter/free`; there is no automatic paid fallback. Free routing may choose different models and have variable latency, output quality or availability. A successful sample is not a broad quality evaluation.

Set `AI_PROVIDER=openrouter` or `AI_PROVIDER=openai` to explicitly choose a provider. OpenRouter uses its own fixed API endpoint, schema-validated Chat Completions, bounded output and no automatic retries. API keys remain server-side. The key diagnostic does not enable features; enabling is controlled by `lib/features.ts`.

For OpenRouter, put `OPENROUTER_API_KEY=your_key` and optionally `OPENROUTER_MODEL=openrouter/free` in `.env.local`. No secret values were moved or printed during this integration. OpenRouter and its selected model provider process generation requests; configure provider data policies in your OpenRouter account as needed. OpenAI-specific `store:false` behavior below describes only the direct OpenAI adapter.

### OpenRouter key checks

An OpenRouter key authenticates to OpenRouter, not directly to OpenAI. Save it as `OPENROUTER_API_KEY=your_key` in `.env.local`, then run `npm run check:openrouter`. This calls only `GET https://openrouter.ai/api/v1/key`; it does not generate content, check model performance or prove available generation credits. No key metadata or raw provider response is printed.

`npm run check:api` selects OpenRouter when `OPENROUTER_API_KEY` exists or an `sk-or-` key is detected in the old `OPENAI_API_KEY` variable. The explicit OpenRouter command never sends an ordinary OpenAI key to OpenRouter as a fallback. The OpenAI checker rejects recognized OpenRouter keys locally. The generation backend remains OpenAI-only and disabled: OpenRouter generation is not yet integrated.

Keep `.env.example` empty of real credentials; it is a shareable template. Actual keys belong only in `.env.local`.

Previously AI features were hidden. That pause has ended: `AI_GENERATION_ENABLED=true` now enables online generation and refinements, with local guidance available as a separate fallback.

## Run

```sh
npm install
npm run dev
```

Open http://127.0.0.1:3000. Keep `PROJECT_CONTEXT.md` as the product handoff; this file describes the implemented generation phase.

## Add your OpenAI key securely

1. In VS Code, copy `.env.example` to `.env.local` at the project root.
2. Edit `.env.local` on your computer:

   ```dotenv
   OPENAI_API_KEY=your_actual_key
   OPENAI_MODEL=gpt-6-luna
   ALLOW_PUBLIC_GENERATION=false
   ```

3. Restart the development server. Enter an idea and select **Find my prompt**.
4. Keep `.env.local` private. It is ignored by Git. Never paste the key into chat, browser code or screenshots. Never prefix it with `NEXT_PUBLIC_`.

The key is read only by the server endpoint and is not returned to the browser. No key is required for **Use local guidance instead**. A missing key produces a setup message, not a simulated AI result. A placeholder `.env.local` is intentionally not created so an existing secret cannot be overwritten.

## Generation behavior

### Check a key from the terminal

Save the key in `.env.local` under `OPENAI_API_KEY` and run `npm run check:openai` in VS Code's terminal. The command loads the file on every invocation, so no app restart is needed. An existing terminal environment variable takes precedence over `.env.local`; remove an outdated terminal override if you want to use the file value.

This makes one small paid Responses request (maximum 32 output tokens, 15-second timeout, no retries). It reports success, authentication/access failure, exhausted quota, temporary rate limits, model/settings issues, or connection failure without printing the key or raw provider errors. Exit code is 0 on success, 1 on failure. It does not enable the hidden AI features or modify `.env.local`.

- One OpenAI Responses API request either generates a prompt or asks up to three essential, task-specific questions.
- Clarifications are finalized in one further request; no repeated question rounds.
- Explicit current instructions take precedence over saved defaults. Unknown facts become placeholders; assumptions and improvements appear separately.
- Defaults include independent tone/detail, target tool, prompt language, audience, clarification policy, explanation visibility, and coding language/tests. Changes save on this device without generating an API request. **For this prompt only** leaves saved defaults unchanged.
- Refinements use the edited prompt as input and support undo. Local-to-AI improvement preserves the local version for undo.
- The app sends the current request, preferences, clarification answers, and (for refinements) current prompt to OpenAI. It does not send the saved library automatically.
- `store: false` disables Responses API response storage; it does not promise zero provider retention. Provider data policies still apply.
- No prompt contents, key, or raw provider errors are written to application logs. Token counts are returned for the current generation.

## Costs and access

The default model is configurable and must be available to your OpenAI project. It uses reasoning effort `none`, at most 1,500 output tokens (2,200 for detailed), a 25-second timeout, no built-in tools and no automatic retries. Requests are bounded to 6,000 idea characters, three answers, 18,000 refinement characters, and a 40 KB request body. Each explicit retry/refinement can incur another charge; cancelling a browser request may not cancel upstream billing.

For this local preview, a per-process backstop permits at most 10 model requests per minute and 100 per 24 hours, counting failed attempts. Limits reset on restart and are NOT a production-wide quota. They do not replace OpenAI billing controls.

Local run commands bind to `127.0.0.1` so the paid preview is not exposed to the local network. Public-host generation is disabled by default. Before public deployment, implement authentication, trusted proxy/origin configuration, durable per-user rate limits and a shared spending quota. `ALLOW_PUBLIC_GENERATION=true` is an explicit override for controlled testing, not production protection. Host checks alone are not authentication. No deployment has been configured.

## Local guidance and storage

Saved prompts, history and preferences persist in this browser. Existing prototype libraries are retained. Guided mode uses deterministic category guidance and specific palindrome/anagram recipes; it does not call AI or claim universal offline understanding. If the app is already open, disconnected users can use those local functions. Reloading/launching offline is not supported yet: PWA shell caching, IndexedDB draft storage and cross-device synchronization are next phases. Browser data can be cleared or evicted, so copy/export important work.

## Verify

```sh
npm run test
npm run typecheck
npm run build
```

Tests use synthetic inputs and mock model responses; they do not spend API credits or prove live model quality.

To evaluate live task understanding after configuring the key, set `RUN_PAID_EVALS=1` in your terminal and run `npm run eval:prompts`. This makes 10 sequential paid calls with synthetic cases across coding, writing, images, video, research, documents and learning. Inspect `evals/results/latest.json` against the included review criteria. Results are ignored by Git; they are qualitative review material, not an objective quality score.

## Next phases

- PWA shell caching, IndexedDB drafts, and broader offline recipes.
- Supabase accounts, private versioned storage and conflict-aware sync.
- Relevant-example retrieval, prioritizing explicit helpfulness feedback.
- Expo mobile app sharing the API and data contracts.

The user has requested publishing the current application to the GitHub `dev` branch and a protected Vercel preview. The `prod` branch remains reserved for production. Use encrypted preview environment variables for the provider key; `.env.local` and `.vercel/` are ignored. `ALLOW_PUBLIC_GENERATION=true` is used only on the access-protected preview so it can serve hosted requests. Do not remove deployment protection before application access controls and durable quotas are in place.
