/**
 * @jest-environment node
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { createMocks } from 'node-mocks-http';

const createSession = jest.fn();

jest.mock('stripe', () =>
  jest.fn().mockImplementation(() => ({ checkout: { sessions: { create: createSession } } })),
);

jest.mock('@/lib/security', () => ({
  checkRateLimit: jest.fn(async () => true),
  getRateLimitKey: jest.fn(() => '127.0.0.1'),
  setSecurityHeaders: jest.fn(),
  validateRequestSize: jest.fn(() => true),
}));

// Test fixtures: one priced item and one still waiting on a price.
jest.mock('@/lib/config', () => ({
  ...jest.requireActual('@/lib/config'),
  ONE_TIME_SERVICES: [
    { id: 'tournament-recap', name: 'Tournament recap', description: 'Recap', price: 150 },
    { id: 'game-annotation', name: 'Game annotation', description: 'Annotation' },
  ],
}));

import handler from '@/pages/api/checkout-service';
import * as security from '@/lib/security';
import { resetStripeClientForTests } from '@/lib/stripe';

function post(body: unknown) {
  return createMocks<NextApiRequest, NextApiResponse>({ method: 'POST', body: body as any });
}

describe('/api/checkout-service', () => {
  const env = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    resetStripeClientForTests();
    process.env.STRIPE_SECRET_KEY = 'sk_test_dummy';
    process.env.NEXT_PUBLIC_SITE_URL = 'https://www.getanchorstudio.com';
    createSession.mockResolvedValue({ id: 'cs_test_9', url: 'https://checkout.stripe.com/c/pay/cs_test_9' });
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  it('rejects non-POST requests', async () => {
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method: 'GET' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(405);
  });

  it('rate-limits repeated attempts', async () => {
    (security.checkRateLimit as jest.Mock).mockResolvedValueOnce(false);
    const { req, res } = post({ service: 'tournament-recap' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(429);
  });

  it.each([{}, { service: 'logo-design' }, { service: 42 }])('rejects an unknown service (%p)', async body => {
    const { req, res } = post(body);
    await handler(req, res);
    expect(res._getStatusCode()).toBe(400);
    expect(createSession).not.toHaveBeenCalled();
  });

  it.each([0, -1, 11, 1.5, '2', null])('rejects quantity %p', async quantity => {
    const { req, res } = post({ service: 'tournament-recap', quantity });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(400);
    expect(createSession).not.toHaveBeenCalled();
  });

  it('rejects a rush value that is not true or false', async () => {
    const { req, res } = post({ service: 'tournament-recap', rush: 'yes' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(400);
  });

  it('refuses to sell an item that has no price yet', async () => {
    const { req, res } = post({ service: 'game-annotation' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(400);
    expect(JSON.parse(res._getData()).error).toMatch(/quoted individually/);
    expect(createSession).not.toHaveBeenCalled();
  });

  it('returns 503 when Stripe is not configured', async () => {
    delete process.env.STRIPE_SECRET_KEY;
    const { req, res } = post({ service: 'tournament-recap' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(503);
  });

  it('creates a one-time payment session priced from config', async () => {
    const { req, res } = post({ service: 'tournament-recap', quantity: 3 });
    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData())).toEqual({ url: 'https://checkout.stripe.com/c/pay/cs_test_9' });
    const args = createSession.mock.calls[0][0];
    expect(args.mode).toBe('payment');
    expect(args.line_items).toEqual([
      { quantity: 3, price_data: { currency: 'usd', unit_amount: 15000, product_data: { name: 'Tournament recap', description: 'Recap' } } },
    ]);
    expect(args.metadata).toEqual({ kind: 'service', service: 'tournament-recap', quantity: '3', rush: 'false' });
    expect(args.success_url).toBe('https://www.getanchorstudio.com/checkout/success?session_id={CHECKOUT_SESSION_ID}');
  });

  it('adds a 25% rush line for each item when rush is chosen', async () => {
    const { req, res } = post({ service: 'tournament-recap', quantity: 2, rush: true });
    await handler(req, res);
    const args = createSession.mock.calls[0][0];
    expect(args.line_items).toHaveLength(2);
    expect(args.line_items[1]).toEqual({
      quantity: 2,
      price_data: { currency: 'usd', unit_amount: 3750, product_data: { name: 'Rush delivery: Tournament recap', description: 'Priority turnaround (+25%)' } },
    });
    expect(args.metadata.rush).toBe('true');
  });

  it('ignores any price or amount sent by the browser', async () => {
    const { req, res } = post({ service: 'tournament-recap', price: 1, unit_amount: 100, amount: 1 });
    await handler(req, res);
    expect(createSession.mock.calls[0][0].line_items[0].price_data.unit_amount).toBe(15000);
  });

  it('returns a generic 502 without leaking Stripe errors', async () => {
    createSession.mockRejectedValueOnce(new Error('secret detail'));
    const { req, res } = post({ service: 'tournament-recap' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(502);
    expect(res._getData()).not.toContain('secret detail');
  });
});
