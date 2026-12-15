/**
 * @jest-environment node
 *
 * Integration tests: these use the real Stripe library (no network calls) to
 * sign payloads exactly as Stripe does, so signature verification is tested
 * end to end through the API route.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { Readable } from 'stream';
import { createMocks } from 'node-mocks-http';
import Stripe from 'stripe';
import handler, { config, readRawBody } from '@/pages/api/stripe-webhook';
import * as events from '@/lib/stripe-events';
import { resetStripeClientForTests } from '@/lib/stripe';

const WEBHOOK_SECRET = 'whsec_test_secret_for_unit_tests';
const stripe = new Stripe('sk_test_dummy');

function makeReq(body: string, headers: Record<string, string>, method = 'POST'): NextApiRequest {
  const stream = Readable.from([Buffer.from(body)]);
  return Object.assign(stream, { method, headers, query: {}, cookies: {} }) as unknown as NextApiRequest;
}

function makeRes() {
  return createMocks<NextApiRequest, NextApiResponse>().res;
}

function signed(payload: object, secret = WEBHOOK_SECRET) {
  const body = JSON.stringify(payload);
  const header = stripe.webhooks.generateTestHeaderString({ payload: body, secret });
  return { body, header };
}

const completedEvent = {
  id: 'evt_test_1',
  object: 'event',
  type: 'checkout.session.completed',
  data: { object: { id: 'cs_test_1', object: 'checkout.session', payment_status: 'paid', customer: 'cus_1', metadata: { plan: 'chess' } } },
};

describe('/api/stripe-webhook', () => {
  const env = { ...process.env };

  beforeEach(() => {
    resetStripeClientForTests();
    process.env.STRIPE_SECRET_KEY = 'sk_test_dummy';
    process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
    delete process.env.RESEND_API_KEY;
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  it('disables the JSON body parser so the raw body can be verified', () => {
    expect(config).toEqual({ api: { bodyParser: false } });
  });

  it('rejects non-POST requests', async () => {
    const res = makeRes();
    await handler(makeReq('', {}, 'GET'), res);
    expect(res._getStatusCode()).toBe(405);
  });

  it('fails closed when the webhook secret is not configured', async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const { body, header } = signed(completedEvent);
    const res = makeRes();
    await handler(makeReq(body, { 'stripe-signature': header }), res);
    expect(res._getStatusCode()).toBe(500);
  });

  it('rejects requests with no signature', async () => {
    const res = makeRes();
    await handler(makeReq(JSON.stringify(completedEvent), {}), res);
    expect(res._getStatusCode()).toBe(400);
  });

  it('accepts a correctly signed event and processes it', async () => {
    const spy = jest.spyOn(events, 'handleStripeEvent');
    const { body, header } = signed(completedEvent);
    const res = makeRes();
    await handler(makeReq(body, { 'stripe-signature': header }), res);

    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData())).toEqual({ received: true, handled: true, action: 'subscription_started', emails: 'skipped' });
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ id: 'evt_test_1', type: 'checkout.session.completed' }));
  });

  it('rejects an event signed with a different secret (forged)', async () => {
    const spy = jest.spyOn(events, 'handleStripeEvent');
    const { body, header } = signed(completedEvent, 'whsec_someone_else');
    const res = makeRes();
    await handler(makeReq(body, { 'stripe-signature': header }), res);
    expect(res._getStatusCode()).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });

  it('rejects a body that was changed after signing (tampered)', async () => {
    const spy = jest.spyOn(events, 'handleStripeEvent');
    const { body, header } = signed(completedEvent);
    const tampered = body.replace('"chess"', '"growth"');
    const res = makeRes();
    await handler(makeReq(tampered, { 'stripe-signature': header }), res);
    expect(res._getStatusCode()).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });

  it('rejects a replayed event with an old timestamp', async () => {
    const body = JSON.stringify(completedEvent);
    const oldTimestamp = Math.floor(Date.now() / 1000) - 60 * 60; // 1 hour ago, past the 5-minute tolerance
    const header = stripe.webhooks.generateTestHeaderString({ payload: body, secret: WEBHOOK_SECRET, timestamp: oldTimestamp });
    const res = makeRes();
    await handler(makeReq(body, { 'stripe-signature': header }), res);
    expect(res._getStatusCode()).toBe(400);
  });

  it('returns 200 for event types it does not act on, so Stripe stops retrying', async () => {
    const { body, header } = signed({ ...completedEvent, type: 'charge.refunded', data: { object: { id: 'ch_1' } } });
    const res = makeRes();
    await handler(makeReq(body, { 'stripe-signature': header }), res);
    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData())).toEqual({ received: true, handled: false });
  });

  it('returns 500 when processing fails so Stripe retries later', async () => {
    jest.spyOn(events, 'handleStripeEvent').mockRejectedValueOnce(new Error('downstream outage'));
    const { body, header } = signed(completedEvent);
    const res = makeRes();
    await handler(makeReq(body, { 'stripe-signature': header }), res);
    expect(res._getStatusCode()).toBe(500);
  });

  it('refuses bodies larger than 1 MB', async () => {
    const huge = Readable.from([Buffer.alloc(1024 * 1024 + 1)]);
    await expect(readRawBody(huge)).rejects.toThrow('Payload too large');
  });
});
