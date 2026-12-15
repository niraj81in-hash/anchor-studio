/**
 * @jest-environment node
 */
import type Stripe from 'stripe';
import { handleStripeEvent } from '@/lib/stripe-events';

function event(type: string, object: Record<string, unknown>, id = 'evt_test'): Stripe.Event {
  return { id, type, data: { object } } as unknown as Stripe.Event;
}

const paidSession = (overrides: Record<string, unknown> = {}) => ({
  id: 'cs_test_1',
  payment_status: 'paid',
  customer: 'cus_1',
  customer_details: { email: 'coach@example.org', name: 'Pat Rivera' },
  metadata: { plan: 'growth', interval: 'quarterly' },
  ...overrides,
});

describe('lib/stripe-events', () => {
  const env = { ...process.env };
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test';
    process.env.NOTIFY_EMAIL = 'hello@getanchorstudio.com';
    process.env.NEXT_PUBLIC_ONBOARDING_URL = 'https://forms.example.com/onboarding';
    fetchMock = jest.fn(async () => ({ ok: true, json: async () => ({ id: 'email_1' }) }));
    (global as any).fetch = fetchMock;
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  const sent = () => fetchMock.mock.calls.map(([, init]) => ({
    headers: init.headers as Record<string, string>,
    body: JSON.parse(init.body as string),
  }));

  it('emails the team and welcomes the client when a checkout is paid', async () => {
    const result = await handleStripeEvent(event('checkout.session.completed', paidSession(), 'evt_123'));
    expect(result).toEqual({ handled: true, action: 'subscription_started', emails: 'sent' });

    const [internal, welcome] = sent();
    expect(internal.body.to).toEqual(['hello@getanchorstudio.com']);
    expect(internal.body.subject).toBe('New subscription: Growth plan (quarterly)');
    expect(internal.body.text).toContain('coach@example.org');
    expect(internal.body.reply_to).toBe('coach@example.org');
    expect(internal.headers['Idempotency-Key']).toBe('evt_123:internal');

    expect(welcome.body.to).toEqual(['coach@example.org']);
    expect(welcome.body.subject).toBe('Welcome to Anchor Studio');
    expect(welcome.body.text).toContain('Hi Pat,');
    expect(welcome.body.text).toContain('https://forms.example.com/onboarding');
    expect(welcome.body.reply_to).toBe('hello@getanchorstudio.com');
    expect(welcome.headers['Idempotency-Key']).toBe('evt_123:welcome');
  });

  it('uses the same idempotency keys when Stripe retries the same event', async () => {
    await handleStripeEvent(event('checkout.session.completed', paidSession(), 'evt_retry'));
    await handleStripeEvent(event('checkout.session.completed', paidSession(), 'evt_retry'));
    const keys = sent().map(s => s.headers['Idempotency-Key']);
    expect(keys).toEqual(['evt_retry:internal', 'evt_retry:welcome', 'evt_retry:internal', 'evt_retry:welcome']);
  });

  it('says a questionnaire is coming when no link is configured', async () => {
    delete process.env.NEXT_PUBLIC_ONBOARDING_URL;
    await handleStripeEvent(event('checkout.session.completed', paidSession()));
    expect(sent()[1].body.text).toContain('We will send you a short onboarding questionnaire shortly.');
  });

  it('still notifies the team when the client email is missing or unusable', async () => {
    await handleStripeEvent(event('checkout.session.completed', paidSession({ customer_details: { email: 'not-an-email', name: null } })));
    const emails = sent();
    expect(emails).toHaveLength(1);
    expect(emails[0].body.to).toEqual(['hello@getanchorstudio.com']);
    expect(emails[0].body.text).toContain('no acknowledgement was sent');
  });

  it('keeps line breaks in a client name out of the subject', async () => {
    await handleStripeEvent(event('checkout.session.completed', paidSession({ customer_details: { email: 'a@b.co', name: 'Eve\r\nBcc: x@y.z' } })));
    expect(sent()[1].body.text.split('\n')[0]).toBe('Hi Eve,');
    expect(sent()[0].body.text).toContain('Name: Eve Bcc: x@y.z');
  });

  it('skips emails without failing when the email service is not configured', async () => {
    delete process.env.RESEND_API_KEY;
    const result = await handleStripeEvent(event('checkout.session.completed', paidSession()));
    expect(result).toEqual({ handled: true, action: 'subscription_started', emails: 'skipped' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throws when an email fails, so the webhook returns 500 and Stripe retries', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) });
    await expect(handleStripeEvent(event('checkout.session.completed', paidSession()))).rejects.toThrow('Email provider responded 503');
  });

  it('does not treat an unpaid completed session as a new client', async () => {
    const result = await handleStripeEvent(event('checkout.session.completed', paidSession({ payment_status: 'unpaid' })));
    expect(result).toEqual({ handled: true, action: 'awaiting_payment' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('flags failed subscription payments', async () => {
    expect(await handleStripeEvent(event('invoice.payment_failed', { id: 'in_1' }))).toEqual({ handled: true, action: 'payment_failed' });
  });

  it('records cancellations', async () => {
    expect(await handleStripeEvent(event('customer.subscription.deleted', { id: 'sub_1' }))).toEqual({ handled: true, action: 'subscription_cancelled' });
  });

  it('ignores event types it does not handle', async () => {
    expect(await handleStripeEvent(event('charge.refunded', { id: 'ch_1' }))).toEqual({ handled: false });
  });

  it('labels one-time orders and emails both sides', async () => {
    const result = await handleStripeEvent(event('checkout.session.completed', paidSession({
      metadata: { kind: 'service', service: 'tournament-recap', quantity: '3', rush: 'true' },
    }), 'evt_order'));
    expect(result).toEqual({ handled: true, action: 'order_paid', emails: 'sent' });
    const [internal, welcome] = sent();
    expect(internal.body.subject).toBe('New order: 3 × Tournament recap, rush delivery');
    expect(internal.body.text).toContain('Order: 3 × Tournament recap, rush delivery');
    expect(welcome.body.text).toContain('Thank you for your order: 3 × Tournament recap, rush delivery.');
  });
});
