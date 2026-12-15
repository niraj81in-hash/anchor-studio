import type Stripe from 'stripe';
import {
  getNotifyAddress,
  isDeliverableAddress,
  isEmailConfigured,
  oneLine,
  sendEmail,
} from '@/lib/email';

// ── Stripe webhook event handling ────────────────────────────────────
// Kept separate from the API route so it can be unit-tested without
// touching signature verification.

export type HandledResult = { handled: boolean; action?: string; emails?: 'sent' | 'skipped' };

const PLAN_NAMES: Record<string, string> = { chess: 'Chess', growth: 'Growth' };
const INTERVAL_NAMES: Record<string, string> = { monthly: 'monthly', quarterly: 'quarterly' };

function planLabel(metadata: Stripe.Metadata | null | undefined): string {
  const plan = PLAN_NAMES[metadata?.plan ?? ''] ?? 'Anchor Studio';
  const interval = INTERVAL_NAMES[metadata?.interval ?? ''] ?? 'monthly';
  return `${plan} plan (${interval})`;
}

export function buildInternalNotice(session: Stripe.Checkout.Session) {
  const name = oneLine(session.customer_details?.name ?? '') || 'Not given';
  const email = session.customer_details?.email ?? 'Not given';
  const customer = typeof session.customer === 'string' ? session.customer : session.customer?.id ?? 'n/a';
  return {
    subject: `New subscription: ${planLabel(session.metadata)}`,
    text: [
      'A new client just subscribed through the website.',
      '',
      `Plan: ${planLabel(session.metadata)}`,
      `Name: ${name}`,
      `Email: ${email}`,
      `Stripe customer: ${customer}`,
      `Checkout session: ${session.id}`,
      '',
      isDeliverableAddress(session.customer_details?.email)
        ? 'An acknowledgement with the onboarding questionnaire was sent to the client.'
        : 'No usable client email was given, so no acknowledgement was sent. Please reach out directly.',
    ].join('\n'),
  };
}

export function buildWelcomeEmail(session: Stripe.Checkout.Session) {
  const firstName = oneLine(session.customer_details?.name ?? '').split(' ')[0];
  const questionnaire = process.env.NEXT_PUBLIC_ONBOARDING_URL;
  const nextStep = questionnaire
    ? `The first step is a short onboarding questionnaire about your organization, audience and goals:\n${questionnaire}\n\nYour first content batch arrives within 24 to 48 hours of receiving it.`
    : 'We will send you a short onboarding questionnaire shortly. Your first content batch arrives within 24 to 48 hours of receiving it.';
  return {
    subject: 'Welcome to Anchor Studio',
    text: [
      firstName ? `Hi ${firstName},` : 'Hi,',
      '',
      `Thank you for subscribing to the ${planLabel(session.metadata)}. Your payment went through, and Stripe has sent your receipt separately.`,
      '',
      nextStep,
      '',
      'If you have any questions, just reply to this email.',
      '',
      'Anchor Studio',
      'hello@getanchorstudio.com',
    ].join('\n'),
  };
}

async function sendSubscriptionEmails(event: Stripe.Event, session: Stripe.Checkout.Session): Promise<'sent' | 'skipped'> {
  if (!isEmailConfigured()) {
    console.error('RESEND_API_KEY is not set; subscription emails were not sent', { session: session.id });
    return 'skipped';
  }

  const notice = buildInternalNotice(session);
  const customerEmail = session.customer_details?.email;

  await sendEmail({
    to: getNotifyAddress(),
    subject: notice.subject,
    text: notice.text,
    ...(isDeliverableAddress(customerEmail) ? { replyTo: customerEmail } : {}),
    idempotencyKey: `${event.id}:internal`,
  });

  if (isDeliverableAddress(customerEmail)) {
    const welcome = buildWelcomeEmail(session);
    await sendEmail({
      to: customerEmail,
      subject: welcome.subject,
      text: welcome.text,
      replyTo: getNotifyAddress(),
      idempotencyKey: `${event.id}:welcome`,
    });
  } else {
    console.warn('Checkout session has no usable customer email; welcome email not sent', { session: session.id });
  }

  return 'sent';
}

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
        interval: session.metadata?.interval,
        customer: typeof session.customer === 'string' ? session.customer : session.customer?.id,
      });
      // Throws on an email failure, so the webhook returns 500 and Stripe
      // retries; idempotency keys stop anyone getting a duplicate.
      const emails = await sendSubscriptionEmails(event, session);
      return { handled: true, action: 'subscription_started', emails };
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
