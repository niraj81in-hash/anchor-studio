import Stripe from 'stripe';
import type { BillingInterval } from '@/lib/pricing';

// ── Stripe (server-side only) ────────────────────────────────────────
// STRIPE_SECRET_KEY never uses the NEXT_PUBLIC_ prefix and never reaches the
// browser. Use a test-mode key (sk_test_…) everywhere except production.

export const PLAN_IDS = ['chess', 'growth'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

// Each plan and billing interval maps to a Stripe Price ID held in an
// environment variable, so prices are managed in the Stripe Dashboard and
// never hardcoded here. Quarterly Prices are recurring every 3 months.
const PLAN_PRICE_ENV: Record<PlanId, Record<BillingInterval, string>> = {
  chess: { monthly: 'STRIPE_PRICE_CHESS', quarterly: 'STRIPE_PRICE_CHESS_QUARTERLY' },
  growth: { monthly: 'STRIPE_PRICE_GROWTH', quarterly: 'STRIPE_PRICE_GROWTH_QUARTERLY' },
};

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && (PLAN_IDS as readonly string[]).includes(value);
}

export function getPriceId(plan: PlanId, interval: BillingInterval = 'monthly'): string | undefined {
  const id = process.env[PLAN_PRICE_ENV[plan][interval]];
  return id && id.startsWith('price_') ? id : undefined;
}

let client: Stripe | null = null;

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error('STRIPE_SECRET_KEY is not set');
  }
  if (!client) {
    client = new Stripe(key, { typescript: true });
  }
  return client;
}

// Test hook: lets tests reset the memoised client between cases.
export function resetStripeClientForTests(): void {
  client = null;
}

// Base URL for redirect targets. Taken from configuration, never from the
// request's Host header, so a forged header can't redirect customers elsewhere.
export function getSiteUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  return url.replace(/\/+$/, '');
}
