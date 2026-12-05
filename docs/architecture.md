# gemini.aesthetics architecture

## Responsibilities

src/features/bookings/rules.js owns clinic-local dates, booking eligibility and treatment lookup without depending on the Cloudflare runtime. src/config.js owns clinic configuration; src/worker.js retains the Durable Object and HTTP adapter. public/ is the deployed browser root. Keep payment and booking contracts stable. public/sw.js includes the new shell assets.

## Directory conventions

- HTML: page structure and semantic content.
- styles/: visual layout, themes and responsive rules.
- scripts/: browser interaction. Preserve classic script order and scope during extraction; do not silently convert to ES modules.
- src/features/<feature>/: feature-owned rules, models and services when a server/application feature needs them.
- src/shared/: small, genuinely shared helpers.
- integrations and data repositories: isolate external calls and persistence from UI and pure rules as those areas are changed.
- docs/: architecture and maintenance guidance; AGENTS.md defines contributor requirements.

Only directories with actual responsibilities should exist. Static sites do not need server/service layers.

## Modules introduced in this change

- `public/styles/index.css`
- `public/scripts/index.js`
- `public/styles/admin.css`
- `public/scripts/admin.js`
- `public/styles/pay.css`
- `public/scripts/pay.js`
- `src/features/bookings/rules.js`

## Interfaces and dependencies

Keep existing entry points and URLs stable. UI calls the existing API; feature services own business decisions; repository/integration adapters perform I/O. Shared helpers must not import features. Configuration is supplied to the owning runtime, and secrets never belong in public assets. Existing compatibility facades retain imports while callers migrate incrementally.

Extracted styles and scripts load from the original HTML positions. CSS relative image URLs are adjusted for the new styles/ directory.

## Verification

```text
Run node --test tests/*.test.mjs. Run node --test tests/*.test.mjs. Check changed JavaScript syntax with node --check; preview the site through its existing hosting/runtime and check navigation, forms and responsive layout.
```

This migration checked extracted source fidelity and JavaScript syntax. Existing application tests are used where available. Browser end-to-end, provider integrations and hardware operation still require their normal environment; syntax checks alone do not prove those flows.

## Incremental migration plan

This is the first architecture migration, not a claim that every legacy module is fully decomposed. Next, split remaining large orchestration files by feature behind explicit interfaces, add behaviour coverage for the affected paths, and migrate one feature per review. Keep generated UI assembly until its shared browser state can be replaced with tested interfaces.

Before substantial code, propose boundaries and directory changes. Refactor by responsibility as complexity grows; keep documentation current. Prefer plain functions and existing platform conventions over new frameworks.
