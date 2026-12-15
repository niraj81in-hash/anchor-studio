import React from 'react';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import Pricing from '@/pages/pricing';
import { PRICING } from '@/lib/config';
import { formatPlanPrice } from '@/lib/pricing';

jest.mock('@/components/ChatBot', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/Nav', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/Footer', () => ({ __esModule: true, default: () => null }));

const sellable = PRICING.filter(p => p.planId);

describe('/pricing', () => {
  it('shows every sellable plan with its monthly price and a Subscribe button', () => {
    render(<Pricing />);
    expect(sellable.length).toBeGreaterThan(0);
    for (const plan of sellable) {
      const card = screen.getByTestId(`plan-${plan.name}`);
      expect(within(card).getByText(formatPlanPrice(plan, 'monthly')!.amount)).toBeInTheDocument();
      expect(within(card).getByRole('button', { name: `Subscribe to ${plan.name} →` })).toBeInTheDocument();
    }
  });

  it('switches to quarterly prices and sends the quarterly choice to checkout', async () => {
    const fetchMock = jest.fn(() => new Promise(() => {}));
    (global as any).fetch = fetchMock;
    render(<Pricing />);

    fireEvent.click(screen.getByRole('radio', { name: /Quarterly/ }));

    const plan = sellable[0];
    const card = screen.getByTestId(`plan-${plan.name}`);
    expect(within(card).getByText(formatPlanPrice(plan, 'quarterly')!.amount)).toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: `Subscribe to ${plan.name} →` }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(JSON.parse((fetchMock.mock.calls[0] as any)[1].body)).toEqual({ plan: plan.planId, interval: 'quarterly' });
  });

  it('keeps the free strategy call as an alternative', () => {
    render(<Pricing />);
    expect(screen.getByRole('link', { name: /Schedule Your Free Call/ })).toBeInTheDocument();
  });
});

describe('PRICING config', () => {
  it('gives every plan with a Subscribe button a monthly price', () => {
    for (const plan of sellable) {
      expect(typeof plan.monthlyPrice).toBe('number');
      expect(plan.monthlyPrice).toBeGreaterThan(0);
    }
  });

  it('uses each Stripe plan key only once', () => {
    const ids = sellable.map(p => p.planId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('lists the four one-time services at the agreed prices', async () => {
    const { ONE_TIME_SERVICES } = await import('@/lib/config');
    expect(ONE_TIME_SERVICES.map(s => [s.id, s.price])).toEqual([
      ['single-post', 75],
      ['tournament-recap', 125],
      ['player-spotlight', 100],
      ['game-annotation', 125],
    ]);
  });
});
