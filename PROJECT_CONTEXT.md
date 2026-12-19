# Better Prompt — project handoff

This file summarizes the product decisions and implementation status from the planning conversation. Read it before continuing development in VS Code. It is a summary, not a verbatim chat transcript.

Implementation update (2026-12-19): the user authorized coding. Intent-aware OpenAI generation, essential clarifications, refinements preserving edits, persistent general/code preferences, local guided fallback, cost backstops, validation tests, and a paid opt-in evaluation script are implemented. The user added `.env.local`; the server was restarted and live requests reached OpenAI, but the provider returned HTTP 429 `credit_balance_exhausted` / `insufficient_quota`. Successful live quality evaluation remains blocked until API credits/quota are available. Never print the environment file. Quota and transient rate-limit messages are now distinguished; 15 mocked tests pass. See `docs/DEVELOPMENT.md` for setup and limits. Cloud database, retrieval, full PWA offline reload, and mobile remain future phases.

## Product

Latest UX update: added animated generation feedback (`components/generation-loader.tsx`) with rotating encouragement, cancel and local alternative, plus a top-bar status component (`components/ai-status.tsx`). `/api/ai-status` verifies OpenRouter authentication and structured-output model metadata without a generation call; cached 60s success/15s failure with concurrent deduplication. Live token-free check passed. Status distinguishes connection verification from successful generation and immediately reflects generation failures. No claim is made that a startup metadata check guarantees available generation quota.

Verification for this update: 22 unit tests pass, TypeScript and production build pass. Browser checks covered rotating loader text, clearing after response, status popover, successful-generation status, amber failure state, offline/reconnect, and mobile layout. Generation responses in these new browser checks were mocked to avoid token spending; the live startup authentication/model check passed. Local preview is http://127.0.0.1:3001.

LATEST OVERRIDE: user has explicitly requested AI be enabled again. `AI_GENERATION_ENABLED=true`. Added OpenRouter generation and provider selection, recognizing the existing OpenRouter key in its legacy variable without displaying or moving it. Default is `openrouter/free`, requiring schema support with bounded output and no automatic retries or paid fallback. One real Python-palindrome generation succeeded through `nvidia/nemotron-3.5-super-vl:free` (763 input / 256 output tokens). Tests now total 19 and type checking passes. Earlier hidden-mode statements below describe past requests only. OpenRouter model selection is configurable via OPENROUTER_MODEL; free routing latency, availability and quality vary.

Latest user direction: hide the AI feature and related messages for now. Implemented `AI_GENERATION_ENABLED=false` in `lib/features.ts`; the UI generates locally, hides AI actions/provider details, and the server endpoint is disabled. Keep the integration and `.env.local` intact for a future explicit re-enable request.

Visual update: interface typography increased across all breakpoints (16px idea/prompt text, larger controls and supporting labels). A top-bar light/dark toggle uses `bp-theme` local storage, defaults to the device theme, and applies before hydration to avoid a bright startup flash. Both theme persistence and mobile layout were checked. AI remains hidden.

Key diagnostic: `npm run check:openai` loads `.env.local` and makes one tiny Responses call (32 output tokens max, no retries), reporting sanitized authentication, quota, rate-limit, model/settings or connection status. This terminal-only tool does not re-enable the AI UI. The key checker is covered by mocked transport tests.

Provider correction: user clarified their current key is from OpenRouter. Added `npm run check:openrouter` (authentication-only GET /api/v1/key) and `npm run check:api` (provider detection). Live OpenRouter authentication PASSED using the key recognized in the legacy OPENAI_API_KEY variable; recommend storing it under OPENROUTER_API_KEY. Generation, model access and generation credit availability have not been tested on OpenRouter. Earlier OpenAI quota errors do not establish whether this OpenRouter account has generation credits. The backend remains OpenAI-only and hidden/disabled pending a future integration request. OpenAI checker now rejects recognized sk-or- keys before sending them. All 17 tests and type checking pass.

A credential was discovered in the shareable `.env.example` and removed without preserving its value in documentation. User was advised to rotate that credential. Never print environment files, including example files, without checking/redacting credential values first. `.env.local` was not modified.

Better Prompt helps everyday AI users turn rough ideas into useful, task-specific prompts with minimal effort. Cover writing, images, video, code, documents, research, and other everyday domains. Generate prompts only; running them to produce the final content is outside the first release.

The user wants a distinctive, engaging, easy interface. Approved visual direction: warm editorial studio, ivory surfaces, dark ink text, vermilion accent, muted green details, expressive serif headings, and clean interface text. Avoid generic AI dashboard styling.

## Platforms and architecture

- Web first: responsive on phone, tablet, laptop, and desktop browsers.
- Later: Expo / React Native app for Android and iPhone, sharing the backend, suitable business logic, types, and validation. Native UI will require adaptation.
- Desktop applications deferred.
- Current web foundation: Next.js App Router, React, TypeScript, custom CSS, lucide-react icons. Tailwind was proposed but is not installed.
- Planned cloud database and authentication: Supabase PostgreSQL and Auth.
- Planned deployment: Vercel, production from the `prod` branch. No deployment configured.
- Keep initial operating and AI costs low.

## Current implementation

The interface is implemented in `app/page.tsx` and `app/globals.css`, with generation contracts/server logic in `lib/` and the endpoint in `app/api/generate/route.ts`.

- Idea composer, category selection, server AI task understanding and essential clarification questions.
- Automatically saved audience, tone, depth, target tool, language, clarification style, explanation visibility, code language and tests preferences; temporary overrides.
- Structured OpenAI Responses generation, editable output, copy, save, edit-preserving refinement and undo.
- Explicit local guided fallback with palindrome/anagram recipes and category rules.
- Saved prompts and recent history stored in browser localStorage.
- Library search and responsive mobile navigation.
- Google Fonts with local fallbacks.

OpenAI integration is implemented but requires the user's key. No Supabase integration, account system, cloud sync, PWA/service worker or IndexedDB storage exists yet. Offline guidance works while the app is already open, not after an offline reload. Target-tool guidance must avoid unsupported syntax; model capabilities are not dynamically verified.

Earlier verification passed: production build and TypeScript. Browser checks covered creation, clarification selections, refinement/undo, clipboard copy, saved library persistence after reload, and mobile navigation/layout. Re-run relevant checks after implementation changes.

## Highest-priority functional change: intent-aware generation

The user tried `palindrome code` and found the prototype output generic. New generation must understand the actual task and add relevant context, instead of wrapping input in a generic domain template.

- Use an economical OpenAI model through a server API.
- Return validated structured data: either a finished prompt with assumptions, or essential clarification questions.
- For a sufficiently clear request, understand intent and generate in one call.
- Ask a short question only when missing information materially changes the result. Prefer selectable answers and a choose-for-me option.
- A clarification response can trigger a second call to produce the final prompt; avoid repetitive clarification loops.
- Add task-specific requirements, examples, edge cases, useful structure, and verification criteria where relevant.
- Preserve explicit intent. Do not invent facts or silently impose requirements. Surface assumptions and use editable placeholders.
- Example: for palindrome code, identify language and string/number behavior, offer normalization choices, include representative examples, edge cases, tests, and explanation preferences as appropriate.
- Evaluate across domains for intent preservation, relevant context, unnecessary questions, usefulness, latency, and cost.

## OpenAI and costs

The user has an OpenAI Platform API key and prefers using it over another provider. They configured it themselves in `.env.local`; the value was not displayed. Live generation is currently blocked by exhausted API credits/quota.

- Store the key only in root `.env.local` as `OPENAI_API_KEY=...` for local development; production uses server environment settings.
- `.gitignore` already excludes `.env*.local`; verify before staging. Never expose the key with `NEXT_PUBLIC_`, client code, logs, chat, or commits.
- Select an available economical model using current official documentation and task evaluations. Model recommendations and pricing in the chat were preliminary, not validated by actual API tests; recheck before integration.
- Bound input and billed output, avoid unnecessary calls and default web search, track usage metadata without logging prompt contents by default, add rate/usage limits, and evaluate caching where beneficial.
- Previous cost estimates were planning assumptions, not measured application costs.

## Persistent customization (approved)

Save customization changes automatically and apply them on future generations without extra clicks. Display a discreet saved status. Do not trigger paid regeneration merely because a preference changed.

General preferences: tone (natural/friendly/professional/direct/creative), detail (concise/balanced/detailed), target AI tool, prompt language, clarification style (ask when essential / use reasonable assumptions), and prompt-only versus short explanation of improvements.

Task-specific preferences should appear only when relevant:

- Code: preferred language, explanation level, request tests.
- Writing: usual audience, tone, spelling convention.
- Images: preferred style and aspect ratio.
- Video: preferred duration and aspect ratio.
- Research: depth and citation requirements.

Priority: explicit current request > current task settings > saved category defaults > general defaults. Support temporary changes using “For this prompt only” and resetting defaults. Do not infer a permanent preference from one past task. Guest preferences persist on device; signed-in preferences sync across devices, including queued offline changes.

## Offline support (approved plan)

- Make the website an installable PWA, caching its application interface after an initial successful online visit/download.
- Use IndexedDB for drafts, cached saved prompts, preferences, and queued sync changes.
- Offline users can create using guided task-specific recipes, edit, copy, and save locally.
- Clearly label “Offline · Guided mode”; local recipes are less capable for unfamiliar requests than the online model.
- OpenAI generation needs internet. Offer “Improve with AI” after reconnecting and preserve the offline version and edits.
- Sync queued changes after reconnecting. Preserve conflicting versions from different devices rather than silently overwriting.
- Browser storage may be cleared or evicted; it is not a permanent backup.
- On-device language models deferred because of download size, memory, battery, and compatibility concerns.

## Database and retrieval (approved plan)

Use Supabase PostgreSQL for:

- Prompts: owner, original request, title, category, timestamps.
- Versions: generated text, edits, structured brief, clarifications, assumptions.
- Explicit user preferences.
- Optional helpfulness feedback and user-approved examples.
- Generation metadata: model, instruction version, token counts, latency, status.

Enforce ownership using database grants and row-level security, including search. Guest data remains local until an explicit account-import/sync flow. API keys never belong in prompt records.

Later, retrieve a small number of relevant examples from the user's own library to improve new prompts (RAG). Begin with category filtering and keyword search; add pgvector semantic/hybrid search when justified. Store/update embeddings when searchable content changes. Saved does not mean successful: prioritize explicit feedback and approved examples. Offer visibility into examples used and disable personalization. Stored examples are untrusted reference data, never instructions overriding the current request or application rules. Cross-user retrieval requires a separate curated or explicitly opted-in collection. Database storage alone does not train the model.

## GitHub and local Git state

Repository: https://github.com/Avdhoot30/better-prompt

- The user created it as PUBLIC during sign-in takeover; retain that choice unless asked otherwise.
- `dev` is the default development branch (renamed from `main`).
- `prod` exists for future production deployments.
- Both remote branches were verified to contain ONLY `README.md`, sharing initial commit `22f7a6be6e55a28db4e0aea47bb35171d7a34c7f`.
- No branch protection or deployment was configured.
- Local prototype files are untracked in the existing local Git repository. Local branch was `master`, with no remote configured at handoff.
- The user requested a README-only remote repository. Do not upload the prototype or these handoff documents until asked. Preserve the local prototype when connecting Git later; do not use destructive reset/clean to reconcile histories.

## Next development sequence

1. Review this context and current implementation with the user in VS Code.
2. Agree on the next coding scope; planning discussions did not authorize implementing all future features at once.
3. Implement the secure OpenAI route, validated intent-aware result/question contract, essential clarification UI, and meaningful task evaluations.
4. Implement persistent preferences and appropriate usage controls.
5. Add offline storage/PWA and guided fallback.
6. Add Supabase accounts, versioned storage and conflict-aware sync.
7. Add retrieval after sufficient useful examples and feedback exist.

The user has now authorized coding. The initial generation/preferences phase is implemented locally. No upload, deployment, or database provisioning has been performed. Further work should start with adding the key locally and running live quality evaluations, then address the remaining offline/cloud phases.

## Run and verify

```sh
npm install
npm run dev
npm run typecheck
npm run build
```

Open http://127.0.0.1:3000. A previously started production preview might still occupy port 3000; inspect before starting a duplicate. During browser verification, `127.0.0.1` worked where `localhost` timed out.
