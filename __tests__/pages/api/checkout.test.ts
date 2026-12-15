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

import handler from '@/pages/api/checkout';
import * as security from '@/lib/security';
import { resetStripeClientForTests } from '@/lib/stripe';

function post(body: unknown, headers: Record<string, string> = {}) {
  return createMocks<NextApiRequest, NextApiResponse>({ method: 'POST', body: body as any, headers });
}

describe('/api/checkout', () => {
  const env = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    resetStripeClientForTests();
    process.env.STRIPE_SECRET_KEY = 'sk_test_dummy';
    process.env.STRIPE_PRICE_CHESS = 'price_chess123';
    process.env.STRIPE_PRICE_GROWTH = 'price_growth456';
    process.env.STRIPE_PRICE_CHESS_QUARTERLY = 'price_chessq';
    process.env.STRIPE_PRICE_GROWTH_QUARTERLY = 'price_growthq';
    process.env.NEXT_PUBLIC_SITE_URL = 'https://www.getanchorstudio.com';
    createSession.mockResolvedValue({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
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
    expect(res.getHeader('Allow')).toBe('POST');
  });

  it('rejects oversized requests', async () => {
    (security.validateRequestSize as jest.Mock).mockReturnValueOnce(false);
    const { req, res } = post({ plan: 'chess' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(413);
    expect(createSession).not.toHaveBeenCalled();
  });

  it('rate-limits repeated attempts', async () => {
    (security.checkRateLimit as jest.Mock).mockResolvedValueOnce(false);
    const { req, res } = post({ plan: 'chess' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(429);
    expect(res.getHeader('Retry-After')).toBe('60');
    expect(createSession).not.toHaveBeenCalled();
  });

  it.each([{}, { plan: 'enterprise' }, { plan: 123 }, undefined])('rejects an unknown plan (%p)', async body => {
    const { req, res } = post(body);
    await handler(req, res);
    expect(res._getStatusCode()).toBe(400);
    expect(createSession).not.toHaveBeenCalled();
  });

  it('returns 503 when the Stripe key is not configured', async () => {
    delete process.env.STRIPE_SECRET_KEY;
    const { req, res } = post({ plan: 'chess' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(503);
  });

  it('returns 503 when the plan has no price configured', async () => {
    delete process.env.STRIPE_PRICE_GROWTH;
    const { req, res } = post({ plan: 'growth' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(503);
    expect(createSession).not.toHaveBeenCalled();
  });

  it('creates a subscription Checkout session for the chosen plan and returns its URL', async () => {
    const { req, res } = post({ plan: 'growth' });
    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData())).toEqual({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({
      mode: 'subscription',
      line_items: [{ price: 'price_growth456', quantity: 1 }],
      success_url: 'https://www.getanchorstudio.com/checkout/success?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: 'https://www.getanchorstudio.com/checkout/cancel?plan=growth',
      metadata: { plan: 'growth', interval: 'monthly' },
      subscription_data: { metadata: { plan: 'growth', interval: 'monthly' } },
    }));
  });

  it('uses the quarterly Price when quarterly billing is chosen', async () => {
    const { req, res } = post({ plan: 'chess', interval: 'quarterly' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(200);
    const args = createSession.mock.calls[0][0];
    expect(args.line_items).toEqual([{ price: 'price_chessq', quantity: 1 }]);
    expect(args.metadata).toEqual({ plan: 'chess', interval: 'quarterly' });
  });

  it.each(['yearly', 'QUARTERLY', 3, null])('rejects an unknown billing interval (%p)', async interval => {
    const { req, res } = post({ plan: 'chess', interval });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(400);
    expect(createSession).not.toHaveBeenCalled();
  });

  it('returns 503 when the quarterly Price is not configured', async () => {
    delete process.env.STRIPE_PRICE_GROWTH_QUARTERLY;
    const { req, res } = post({ plan: 'growth', interval: 'quarterly' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(503);
  });

  it('ignores a client-supplied price and uses only the configured one', async () => {
    const { req, res } = post({ plan: 'chess', price: 'price_attacker', amount: 1 });
    await handler(req, res);
    const args = createSession.mock.calls[0][0];
    expect(args.line_items).toEqual([{ price: 'price_chess123', quantity: 1 }]);
  });

  it('builds redirect URLs from configuration, not the Host header', async () => {
    const { req, res } = post({ plan: 'chess' }, { host: 'evil.example.com' });
    await handler(req, res);
    const args = createSession.mock.calls[0][0];
    expect(args.success_url.startsWith('https://www.getanchorstudio.com/')).toBe(true);
    expect(args.cancel_url.startsWith('https://www.getanchorstudio.com/')).toBe(true);
  });

  it('returns a generic 502 without leaking Stripe errors', async () => {
    createSession.mockRejectedValueOnce(new Error('No such price: price_chess123; secret detail'));
    const { req, res } = post({ plan: 'chess' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(502);
    expect(res._getData()).not.toContain('secret detail');
  });

  it('returns 502 when Stripe returns a session without a URL', async () => {
    createSession.mockResolvedValueOnce({ id: 'cs_test_2', url: null });
    const { req, res } = post({ plan: 'chess' });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(502);
  });
});
