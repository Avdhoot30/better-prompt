# Better Prompt

A warm editorial prototype for turning rough ideas into usable prompts.

Intent-aware OpenAI generation and automatically saved preferences are now implemented. See [development and secure API-key setup](docs/DEVELOPMENT.md) before enabling AI generation.

## Continue development in VS Code

Open `Better Prompt.code-workspace` and read [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for the approved product decisions, current implementation status, and next steps. The handoff is a summary of the planning conversation, not a transferred chat session.

## Branches and deployment

`dev` contains ongoing development. `prod` is reserved for approved production releases. Vercel previews use the `dev` commit. Keep provider keys in encrypted Vercel preview variables; never commit `.env.local`. Hosted generation must remain behind deployment protection until application accounts and durable quotas are implemented.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000.

## Prototype scope

- Intent-aware OpenAI generation with essential clarification questions and explicit assumptions.
- Persistent preferences and a separate local guided fallback; no account required.
- Editable results, copy, save, refinements with undo, recent history, and search.
- Saved prompts and recent history persist in this browser's local storage. Clearing browser storage removes them.
- Responsive layouts and keyboard-accessible controls.

Online generation sends the current request and preferences to OpenAI through a server endpoint. The API key stays on the server. Local guided mode sends no AI request. Fonts are loaded from Google Fonts, with local fallbacks. PWA offline reload, database sync, and retrieval are future phases.

## Checks

```sh
npm run typecheck
npm run build
npm run test
```
