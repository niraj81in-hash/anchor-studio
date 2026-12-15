// ── Transactional email (server-side only) ───────────────────────────
// Sends through Resend's REST API with fetch, so no extra dependency.
// Every send carries an idempotency key so a retried Stripe webhook never
// emails anyone twice (Resend keeps keys for 24 hours).

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  idempotencyKey: string;
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export function getFromAddress(): string {
  return process.env.EMAIL_FROM || 'Anchor Studio <hello@getanchorstudio.com>';
}

export function getNotifyAddress(): string {
  return process.env.NOTIFY_EMAIL || 'hello@getanchorstudio.com';
}

const EMAIL_RE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
export function isDeliverableAddress(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value);
}

/** Strip line breaks so values from Stripe can't add lines to a subject. */
export function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export async function sendEmail(email: OutgoingEmail): Promise<{ id: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    throw new Error('RESEND_API_KEY is not set');
  }

  const res = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': email.idempotencyKey.slice(0, 256),
    },
    body: JSON.stringify({
      from: getFromAddress(),
      to: [email.to],
      subject: oneLine(email.subject),
      text: email.text,
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
    }),
  });

  if (!res.ok) {
    throw new Error(`Email provider responded ${res.status}`);
  }

  const data = (await res.json()) as { id?: string };
  return { id: data.id ?? '' };
}
