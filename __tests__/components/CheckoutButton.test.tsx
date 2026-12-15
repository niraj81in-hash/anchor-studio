import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CheckoutButton from '@/components/CheckoutButton';

describe('CheckoutButton', () => {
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
    (global as any).fetch = jest.fn();
  });

  it('posts the plan and redirects to the Stripe Checkout URL', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' }) });
    render(<CheckoutButton plan="chess" label="Subscribe to Chess" />);

    fireEvent.click(screen.getByRole('button', { name: 'Subscribe to Chess' }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_1'));
    expect(global.fetch).toHaveBeenCalledWith('/api/checkout', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ plan: 'chess', interval: 'monthly' }),
    }));
  });

  it('disables the button while checkout is opening', async () => {
    (global.fetch as jest.Mock).mockReturnValue(new Promise(() => {}));
    render(<CheckoutButton plan="growth" />);
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(screen.getByRole('button')).toBeDisabled());
    expect(screen.getByRole('button')).toHaveTextContent('Opening secure checkout');
  });

  it('shows the error and re-enables the button when checkout fails', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: false, json: async () => ({ error: 'Checkout is not available right now' }) });
    render(<CheckoutButton plan="growth" />);
    fireEvent.click(screen.getByRole('button'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Checkout is not available right now');
    expect(screen.getByRole('button')).not.toBeDisabled();
    expect(assign).not.toHaveBeenCalled();
  });
});
