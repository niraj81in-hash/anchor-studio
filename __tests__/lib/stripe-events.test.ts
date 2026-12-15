/**
 * @jest-environment node
 */
import type Stripe from 'stripe';
import { handleStripeEvent } from '@/lib/stripe-events';

function event(type: string, object: Record<string, unknown>): Stripe.Event {
  return { id: 'evt_test', type, data: { object } } as unknown as Stripe.Event;
}

describe('lib/stripe-events', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  it('records a new subscription when checkout completes with a paid status', async () => {
    const result = await handleStripeEvent(
      event('checkout.session.completed', {
        id: 'cs_test_1', payment_status: 'paid', customer: 'cus_1', metadata: { plan: 'chess' },
      }),
    );
    expect(result).toEqual({ handled: true, action: 'subscription_started' });
    expect(console.info).toHaveBeenCalledWith('New subscription', expect.objectContaining({ plan: 'chess', customer: 'cus_1' }));
  });

  it('does not treat an unpaid completed session as a new client', async () => {
    const result = await handleStripeEvent(
      event('checkout.session.completed', { id: 'cs_test_2', payment_status: 'unpaid' }),
    );
    expect(result).toEqual({ handled: true, action: 'awaiting_payment' });
  });

  it('flags failed subscription payments', async () => {
    const result = await handleStripeEvent(event('invoice.payment_failed', { id: 'in_1' }));
    expect(result).toEqual({ handled: true, action: 'payment_failed' });
  });

  it('records cancellations', async () => {
    const result = await handleStripeEvent(event('customer.subscription.deleted', { id: 'sub_1' }));
    expect(result).toEqual({ handled: true, action: 'subscription_cancelled' });
  });

  it('ignores event types it does not handle', async () => {
    const result = await handleStripeEvent(event('charge.refunded', { id: 'ch_1' }));
    expect(result).toEqual({ handled: false });
  });
});
