import type Stripe from 'stripe';

// ── Stripe webhook event handling ────────────────────────────────────
// Kept separate from the API route so it can be unit-tested and extended
// (e.g. notify the founder, send the onboarding questionnaire) without
// touching signature verification.

export type HandledResult = { handled: boolean; action?: string };

export async function handleStripeEvent(event: Stripe.Event): Promise<HandledResult> {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      // Only treat it as a new client once Stripe reports the payment as paid.
      if (session.payment_status !== 'paid') {
        return { handled: true, action: 'awaiting_payment' };
      }
      console.info('New subscription', {
        session: session.id,
        plan: session.metadata?.plan,
        customer: typeof session.customer === 'string' ? session.customer : session.customer?.id,
      });
      // TODO(after-payment): notify hello@ and send onboarding link once decided.
      return { handled: true, action: 'subscription_started' };
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      console.warn('Subscription payment failed', { invoice: invoice.id });
      return { handled: true, action: 'payment_failed' };
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      console.info('Subscription cancelled', { subscription: sub.id });
      return { handled: true, action: 'subscription_cancelled' };
    }

    default:
      return { handled: false };
  }
}
