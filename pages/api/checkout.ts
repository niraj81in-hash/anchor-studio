import type { NextApiRequest, NextApiResponse } from 'next';
import { getPriceId, getSiteUrl, getStripe, isPlanId } from '@/lib/stripe';
import { isBillingInterval, type BillingInterval } from '@/lib/pricing';
import {
  checkRateLimit,
  getRateLimitKey,
  setSecurityHeaders,
  validateRequestSize,
} from '@/lib/security';

export interface CheckoutResponse {
  url?: string;
  error?: string;
}

// POST { plan: 'chess' | 'growth', interval?: 'monthly' | 'quarterly' } → { url } of a Stripe-hosted Checkout page.
// The browser redirects to that URL; card details never touch this server.
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CheckoutResponse>,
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

  const body = (req.body ?? {}) as { plan?: unknown; interval?: unknown };
  const { plan } = body;
  if (!isPlanId(plan)) {
    return res.status(400).json({ error: 'Unknown plan' });
  }

  if (body.interval !== undefined && !isBillingInterval(body.interval)) {
    return res.status(400).json({ error: 'Unknown billing interval' });
  }
  const interval: BillingInterval = body.interval ?? 'monthly';

  const priceId = getPriceId(plan, interval);
  if (!process.env.STRIPE_SECRET_KEY || !priceId) {
    console.error('Stripe checkout is not configured for', plan, interval);
    return res.status(503).json({ error: 'Checkout is not available right now' });
  }

  const siteUrl = getSiteUrl();

  try {
    const session = await getStripe().checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/checkout/cancel?plan=${plan}`,
      allow_promotion_codes: true,
      billing_address_collection: 'auto',
      metadata: { plan, interval },
      subscription_data: { metadata: { plan, interval } },
    });

    if (!session.url) {
      throw new Error('Stripe returned a session without a URL');
    }

    return res.status(200).json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Stripe checkout error:', message);
    // Never echo Stripe's error text to the browser.
    return res.status(502).json({ error: 'Could not start checkout. Please try again.' });
  }
}
