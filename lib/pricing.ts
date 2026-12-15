import type { PricingPlan } from '@/types';

// ── Display pricing ──────────────────────────────────────────────────
// What visitors see. Stripe charges the Price IDs configured in env, so the
// Stripe Prices must be set to match these numbers (see TEST_PLAN.md).

export const BILLING_INTERVALS = ['monthly', 'quarterly'] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export const QUARTERLY_DISCOUNT = 0.2; // 20% off when billed every 3 months

export function isBillingInterval(value: unknown): value is BillingInterval {
  return typeof value === 'string' && (BILLING_INTERVALS as readonly string[]).includes(value);
}

/** Total charged every 3 months, after the quarterly discount, in whole dollars. */
export function quarterlyTotal(monthlyPrice: number): number {
  return Math.round(monthlyPrice * 3 * (1 - QUARTERLY_DISCOUNT));
}

/** Effective monthly cost on quarterly billing, in whole dollars. */
export function quarterlyPerMonth(monthlyPrice: number): number {
  return Math.round(monthlyPrice * (1 - QUARTERLY_DISCOUNT));
}

const usd = (n: number) => `$${n.toLocaleString('en-US')}`;

export interface PriceDisplay {
  amount: string;   // headline, e.g. "$400/mo" or "$960/quarter"
  note: string;     // supporting line under the headline
}

export function formatPlanPrice(plan: PricingPlan, interval: BillingInterval): PriceDisplay | null {
  if (typeof plan.monthlyPrice !== 'number') return null;
  if (interval === 'quarterly') {
    return {
      amount: `${usd(quarterlyTotal(plan.monthlyPrice))}/quarter`,
      note: `${usd(quarterlyPerMonth(plan.monthlyPrice))}/mo billed every 3 months. Save ${Math.round(QUARTERLY_DISCOUNT * 100)}%.`,
    };
  }
  return { amount: `${usd(plan.monthlyPrice)}/mo`, note: 'Billed monthly. Cancel anytime.' };
}
