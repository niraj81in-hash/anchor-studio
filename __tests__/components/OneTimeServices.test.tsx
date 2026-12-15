import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import OneTimeServices from '@/components/OneTimeServices';
import type { OneTimeService } from '@/types';

const services: OneTimeService[] = [
  { id: 'tournament-recap', name: 'Tournament recap', description: 'Recap', price: 150 },
  { id: 'game-annotation', name: 'Game annotation', description: 'Annotation' },
];

describe('OneTimeServices', () => {
  const assign = jest.fn();
  const originalLocation = window.location;

  beforeAll(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: { ...originalLocation, assign } });
  });
  afterAll(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });
  beforeEach(() => {
    assign.mockReset();
    (global as any).fetch = jest.fn(async () => ({ ok: true, json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_test_9' }) }));
  });

  it('shows "Ask for a price" for items without a price', () => {
    render(<OneTimeServices services={services} />);
    const card = screen.getByTestId('service-game-annotation');
    expect(within(card).getByRole('link', { name: 'Ask for a price' })).toBeInTheDocument();
    expect(within(card).queryByRole('button')).toBeNull();
  });

  it('updates the total for quantity and rush, then checks out with those choices', async () => {
    render(<OneTimeServices services={services} />);
    const card = screen.getByTestId('service-tournament-recap');
    expect(within(card).getByRole('button')).toHaveTextContent('Buy now · $150');

    fireEvent.change(within(card).getByLabelText('Quantity for Tournament recap'), { target: { value: '2' } });
    fireEvent.click(within(card).getByLabelText('Rush delivery for Tournament recap'));
    // (150 + 37.50 rush) × 2
    expect(within(card).getByRole('button')).toHaveTextContent('Buy now · $375');

    fireEvent.click(within(card).getByRole('button'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_9'));
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('/api/checkout-service');
    expect(JSON.parse(init.body)).toEqual({ service: 'tournament-recap', quantity: 2, rush: true });
  });

  it('shows the error when checkout fails', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'Checkout is not available right now' }) });
    render(<OneTimeServices services={services} />);
    fireEvent.click(within(screen.getByTestId('service-tournament-recap')).getByRole('button'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Checkout is not available right now');
  });
});
