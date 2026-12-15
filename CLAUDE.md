# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start development server at localhost:3000
npm run build        # Production build
npm run lint         # ESLint via next lint
npm run type-check   # TypeScript check without emitting (tsc --noEmit)
npm test             # Jest unit tests (with coverage)
```

Jest tests live in `__tests__/` (run with `npm test`) and cover the security helpers (`lib/security`), the `/api/chat` and `/api/generate` routes, and the ErrorBoundary. Type-checking plus these tests are the correctness gates.

## Environment setup

Copy `.env.local.example` to `.env.local` and fill in:

| Variable | Description |
|---|---|
| `ANTHROPIC_API_KEY` | Server-side only — never use `NEXT_PUBLIC_` prefix |
| `NEXT_PUBLIC_SITE_URL` | Full URL including `https://` |
| `NEXT_PUBLIC_CALENDLY_URL` | Booking link used in CTA buttons |
| `STRIPE_SECRET_KEY` | Server-side only; test-mode key outside production |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for `/api/stripe-webhook` |
| `STRIPE_PRICE_CHESS`, `STRIPE_PRICE_GROWTH` (+ `_QUARTERLY`) | Stripe Price IDs, monthly and every-3-months |
| `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFY_EMAIL` | Emails sent after a new subscription (server-side) |
| `NEXT_PUBLIC_ONBOARDING_URL` | Onboarding questionnaire link in the welcome email and success page |
| `NEXT_PUBLIC_STRIPE_PORTAL_URL` | Optional Stripe customer portal login link |

## Architecture

**Next.js 14 Pages Router** (not App Router). All routing is file-based under `pages/`.

### Single source of truth

`lib/config.ts` owns all site copy — services, niches, comparison table, founder bio, how-it-works steps. Pages import from here; never hardcode content in page files.

**Pricing Information**: The Chess and Growth plans show their founding-client prices publicly (`monthlyPrice` in `lib/config.ts`; quarterly is derived at 20% off in `lib/pricing.ts`) with Subscribe buttons that open Stripe Checkout. The displayed prices must match the Stripe Prices behind the `STRIPE_PRICE_*` variables; Stripe charges the Price, not the text. Custom projects are still quoted on a call, and `/pricing` keeps the Calendly booking as the alternative.

### Claude / AI layer

- `lib/anthropic.ts` — instantiates the Anthropic client once, exports `chat()` (Haiku, 400 tokens, for the chatbot) and `generateContent()` (Sonnet, for long-form content). Contains `ANCHOR_STUDIO_SYSTEM` — the chatbot's persona prompt (does NOT quote specific prices).
- `lib/chess-hub.ts` — builds chess-specific prompts and calls `generateContent()`. Contains one exported function per `ContentType`: `generateNewsletter`, `annotateGame`, `generateTournamentRecap`, `generateSocialPost`, `generateLesson`.

All Claude calls are **server-side only**. `ANTHROPIC_API_KEY` never reaches the browser.

### API routes

- `pages/api/chat.ts` — chatbot proxy. Accepts `POST { messages: Message[] }`, strips history to last 10 turns, returns `{ reply }`. Used by `ChatBot.tsx`.
- `pages/api/generate.ts` — chess-club-hub content endpoint. Accepts `POST { type: ContentType, club: string, data: {...} }`, dispatches to the matching `lib/chess-hub.ts` function. Called by the external chess-club-hub platform.
- `pages/api/checkout.ts` — Stripe Checkout. Accepts `POST { plan: 'chess' | 'growth', interval?: 'monthly' | 'quarterly' }`, creates a subscription Checkout session using the Price ID from env, returns `{ url }`. Prices are never taken from the client.
- `pages/api/checkout-service.ts` — one-time purchases. Accepts `POST { service, quantity (1-10), rush }`, builds the Checkout line items from `ONE_TIME_SERVICES` in `lib/config.ts` (price in dollars) plus a 25% rush line per item, `mode: 'payment'`. Items without a `price` can't be bought. Custom quotes are sent as Stripe invoices from the Dashboard, not through the site.
- `pages/api/stripe-webhook.ts` — verifies the Stripe signature on the raw body (body parser off) and hands events to `lib/stripe-events.ts`, which on a paid checkout emails `NOTIFY_EMAIL` and sends the client a welcome email with the onboarding questionnaire (`lib/email.ts`, Resend, idempotent per event).

### Type system

All shared types live in `types/index.ts`. The `ContentType` union drives both the API route's switch statement and `lib/chess-hub.ts`'s prompt map — keep them in sync when adding new content types.

## chess-club-hub integration

`chess-club-hub` is a separate repo and brand. This site serves as its AI content backend. The `pages/api/generate.ts` endpoint is the contract surface — the chess-club-hub platform POSTs to it. Changes to that endpoint's request/response shape are breaking changes for an external consumer.

## Path aliases

`@/` maps to the project root (configured in `tsconfig.json`). Use `@/lib/...`, `@/types`, `@/components/...` for imports.
