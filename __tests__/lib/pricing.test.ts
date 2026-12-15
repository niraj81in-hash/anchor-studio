import { formatPlanPrice, isBillingInterval, quarterlyPerMonth, quarterlyTotal, QUARTERLY_DISCOUNT } from '@/lib/pricing';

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
});
