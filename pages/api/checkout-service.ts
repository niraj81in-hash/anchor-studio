import type { NextApiRequest, NextApiResponse } from 'next';
import { getSiteUrl, getStripe } from '@/lib/stripe';
import { ONE_TIME_SERVICES } from '@/lib/config';
import { MAX_SERVICE_QUANTITY, rushFeeCents } from '@/lib/pricing';
import {
  checkRateLimit,
  getRateLimitKey,
  setSecurityHeaders,
  validateRequestSize,
} from '@/lib/security';

export interface ServiceCheckoutResponse {
  url?: string;
  error?: string;
}

// POST { service, quantity?, rush? } → { url } of a Stripe-hosted Checkout page
// for a one-time purchase. Amounts come only from ONE_TIME_SERVICES in
// lib/config.ts; anything price-like in the request body is ignored.
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ServiceCheckoutResponse>,
) {
  setSecurityHeaders(res);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!validateRequestSize(req)) {
    return res.status(413).json({ error: 'Request payload too large' });
  }

  if (!(await checkRateLimit(getRateLimitKey(req)))) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  }

  const body = (req.body ?? {}) as { service?: unknown; quantity?: unknown; rush?: unknown };
  const service = ONE_TIME_SERVICES.find(s => s.id === body.service);
  if (!service) {
    return res.status(400).json({ error: 'Unknown service' });
  }

  const quantity = body.quantity === undefined ? 1 : body.quantity;
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_SERVICE_QUANTITY) {
    return res.status(400).json({ error: `Quantity must be a whole number from 1 to ${MAX_SERVICE_QUANTITY}` });
  }

  if (body.rush !== undefined && typeof body.rush !== 'boolean') {
    return res.status(400).json({ error: 'Invalid rush option' });
  }
  const rush = body.rush === true;

  if (typeof service.price !== 'number' || service.price <= 0) {
    return res.status(400).json({ error: 'This service is quoted individually. Please book a call.' });
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    console.error('Stripe checkout is not configured');
    return res.status(503).json({ error: 'Checkout is not available right now' });
  }

  const lineItems = [
    {
      quantity,
      price_data: {
        currency: 'usd',
        unit_amount: Math.round(service.price * 100),
        product_data: { name: service.name, description: service.description },
      },
    },
  ];
  if (rush) {
    lineItems.push({
      quantity,
      price_data: {
        currency: 'usd',
        unit_amount: rushFeeCents(service.price),
        product_data: { name: `Rush delivery: ${service.name}`, description: 'Priority turnaround (+25%)' },
      },
    });
  }

  const siteUrl = getSiteUrl();
  const metadata = { kind: 'service', service: service.id, quantity: String(quantity), rush: String(rush) };

  try {
    const session = await getStripe().checkout.sessions.create({
      mode: 'payment',
      line_items: lineItems,
      success_url: `${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/checkout/cancel`,
      allow_promotion_codes: true,
      billing_address_collection: 'auto',
      customer_creation: 'always',
      metadata,
      payment_intent_data: { metadata },
    });

    if (!session.url) {
      throw new Error('Stripe returned a session without a URL');
    }
    return res.status(200).json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Stripe service checkout error:', message);
    return res.status(502).json({ error: 'Could not start checkout. Please try again.' });
  }
}
