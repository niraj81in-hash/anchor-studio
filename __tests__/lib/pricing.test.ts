import { formatPlanPrice, isBillingInterval, quarterlyPerMonth, quarterlyTotal, QUARTERLY_DISCOUNT, RUSH_SURCHARGE, rushFeeCents, serviceTotalCents, formatUsdCents } from '@/lib/pricing';

describe('lib/pricing', () => {
  it('gives 20% off on quarterly billing', () => {
    expect(QUARTERLY_DISCOUNT).toBe(0.2);
    expect(quarterlyTotal(400)).toBe(960);
    expect(quarterlyTotal(900)).toBe(2160);
    expect(quarterlyPerMonth(400)).toBe(320);
    expect(quarterlyPerMonth(900)).toBe(720);
  });

  it('formats monthly and quarterly prices', () => {
    const plan = { name: 'Growth', monthlyPrice: 900, features: [] };
    expect(formatPlanPrice(plan, 'monthly')).toEqual({ amount: '$900/mo', note: 'Billed monthly. Cancel anytime.' });
    expect(formatPlanPrice(plan, 'quarterly')).toEqual({ amount: '$2,160/quarter', note: '$720/mo billed every 3 months. Save 20%.' });
  });

  it('returns null for a plan without a price', () => {
    expect(formatPlanPrice({ name: 'Custom', features: [] }, 'monthly')).toBeNull();
  });

  it('accepts only monthly and quarterly', () => {
    expect(isBillingInterval('monthly')).toBe(true);
    expect(isBillingInterval('quarterly')).toBe(true);
    expect(isBillingInterval('yearly')).toBe(false);
  });

  it('adds 25% per item for rush delivery', () => {
    expect(RUSH_SURCHARGE).toBe(0.25);
    expect(rushFeeCents(100)).toBe(2500);
    expect(rushFeeCents(125)).toBe(3125);
    expect(rushFeeCents(75)).toBe(1875);
    expect(serviceTotalCents(125, 1, false)).toBe(12500);
    expect(serviceTotalCents(125, 2, true)).toBe(31250);
    expect(formatUsdCents(12500)).toBe('$125');
    expect(formatUsdCents(31250)).toBe('$312.50');
    expect(formatUsdCents(156250)).toBe('$1,562.50');
  });
});
