/**
 * @jest-environment node
 */
import { isDeliverableAddress, oneLine, sendEmail, getFromAddress, getNotifyAddress } from '@/lib/email';

describe('lib/email', () => {
  const env = { ...process.env };
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test';
    fetchMock = jest.fn(async () => ({ ok: true, json: async () => ({ id: 'email_1' }) }));
    (global as any).fetch = fetchMock;
  });

  afterEach(() => { process.env = { ...env }; });

  it('sends a plain-text email through Resend with an idempotency key', async () => {
    const result = await sendEmail({ to: 'a@b.co', subject: 'Hi', text: 'Body', idempotencyKey: 'evt_1:welcome', replyTo: 'hello@getanchorstudio.com' });
    expect(result).toEqual({ id: 'email_1' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers).toEqual(expect.objectContaining({ Authorization: 'Bearer re_test', 'Idempotency-Key': 'evt_1:welcome' }));
    expect(JSON.parse(init.body)).toEqual({ from: getFromAddress(), to: ['a@b.co'], subject: 'Hi', text: 'Body', reply_to: 'hello@getanchorstudio.com' });
  });

  it('throws without an API key and sends nothing', async () => {
    delete process.env.RESEND_API_KEY;
    await expect(sendEmail({ to: 'a@b.co', subject: 'x', text: 'y', idempotencyKey: 'k' })).rejects.toThrow('RESEND_API_KEY is not set');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throws on a provider error without exposing the response body', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 422, json: async () => ({ message: 'secret detail' }) });
    await expect(sendEmail({ to: 'a@b.co', subject: 'x', text: 'y', idempotencyKey: 'k' })).rejects.toThrow('Email provider responded 422');
  });

  it('defaults sender and notification addresses to hello@getanchorstudio.com', () => {
    delete process.env.EMAIL_FROM;
    delete process.env.NOTIFY_EMAIL;
    expect(getFromAddress()).toBe('Anchor Studio <hello@getanchorstudio.com>');
    expect(getNotifyAddress()).toBe('hello@getanchorstudio.com');
  });

  it.each([['coach@example.org', true], ['a@b.co', true], ['no-at-sign', false], ['a@b', false], ['x@y.z, other@evil.com', false], [null, false]])(
    'isDeliverableAddress(%p) is %p', (value, expected) => {
      expect(isDeliverableAddress(value)).toBe(expected);
    });

  it('oneLine removes line breaks', () => {
    expect(oneLine('Line one\r\nBcc: x')).toBe('Line one Bcc: x');
  });
});
