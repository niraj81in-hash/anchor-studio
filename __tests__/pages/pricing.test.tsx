import React from 'react';
import { render, screen, within } from '@testing-library/react';
import Pricing from '@/pages/pricing';
import { PRICING } from '@/lib/config';

jest.mock('@/components/ChatBot', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/Nav', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/Footer', () => ({ __esModule: true, default: () => null }));

describe('/pricing', () => {
  it('shows every sellable plan with its price and a Subscribe button', () => {
    render(<Pricing />);
    const sellable = PRICING.filter(p => p.planId);
    expect(sellable.length).toBeGreaterThan(0);

    for (const plan of sellable) {
      const card = screen.getByTestId(`plan-${plan.name}`);
      expect(within(card).getByText(plan.price as string)).toBeInTheDocument();
      expect(within(card).getByRole('button', { name: `Subscribe to ${plan.name} →` })).toBeInTheDocument();
    }
  });

  it('keeps the free strategy call as an alternative', () => {
    render(<Pricing />);
    expect(screen.getByRole('link', { name: /Schedule Your Free Call/ })).toBeInTheDocument();
  });
});

describe('PRICING config', () => {
  it('gives every plan with a Subscribe button a displayed price', () => {
    for (const plan of PRICING.filter(p => p.planId)) {
      expect(plan.price).toMatch(/^\$\d[\d,]*\/mo$/);
    }
  });

  it('uses each Stripe plan key only once', () => {
    const ids = PRICING.map(p => p.planId).filter(Boolean);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
