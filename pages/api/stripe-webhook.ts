import type { NextApiRequest, NextApiResponse } from 'next';
import type { Readable } from 'stream';
import { getStripe } from '@/lib/stripe';
import { handleStripeEvent } from '@/lib/stripe-events';

// Stripe signs the raw request body, so Next's JSON body parser must be off.
export const config = { api: { bodyParser: false } };

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB, well above any Stripe event

export async function readRawBody(req: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk as Uint8Array);
    size += buf.length;
    if (size > MAX_BODY_BYTES) {
      throw new Error('Payload too large');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) {
    console.error('Stripe webhook is not configured');
    return res.status(500).json({ error: 'Server configuration error' });
  }

  const signature = req.headers['stripe-signature'];
  if (typeof signature !== 'string' || !signature) {
    return res.status(400).json({ error: 'Missing signature' });
  }

  let event;
  try {
    const rawBody = await readRawBody(req);
    event = getStripe().webhooks.constructEvent(rawBody, signature, secret);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.warn('Rejected Stripe webhook:', message);
    return res.status(400).json({ error: 'Invalid signature' });
  }

  try {
    const result = await handleStripeEvent(event);
    return res.status(200).json({ received: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Stripe webhook handler failed:', message);
    // 500 tells Stripe to retry the event later.
    return res.status(500).json({ error: 'Handler failed' });
  }
}
