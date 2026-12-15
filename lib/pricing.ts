import type { PricingPlan } from '@/types';

// ── Display pricing ──────────────────────────────────────────────────
// What visitors see. Stripe charges the Price IDs configured in env, so the
// Stripe Prices must be set to match these numbers (see TEST_PLAN.md).

export const BILLING_INTERVALS = ['monthly', 'quarterly'] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export const QUARTERLY_DISCOUNT = 0.2; // 20% off when billed every 3 months
export const RUSH_SURCHARGE = 0.25;    // +25% per item for rush delivery
export const MAX_SERVICE_QUANTITY = 10;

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

/** Rush fee per item, in cents (exactly 25%, e.g. $125 gives 3125). */
export function rushFeeCents(price: number): number {
  return Math.round(price * 100 * RUSH_SURCHARGE);
}

/** Order total for a one-time service, in cents. */
export function serviceTotalCents(price: number, quantity: number, rush: boolean): number {
  return (price * 100 + (rush ? rushFeeCents(price) : 0)) * quantity;
}

/** "$125" for whole dollars, "$156.25" otherwise. */
export function formatUsdCents(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars)
    ? usd(dollars)
    : `$${dollars.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
