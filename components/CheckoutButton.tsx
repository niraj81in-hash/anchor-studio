import { useState } from 'react';
import type { PlanId } from '@/lib/stripe';
import type { BillingInterval } from '@/lib/pricing';

interface Props {
  plan: PlanId;
  interval?: BillingInterval;
  label?: string;
  className?: string;
}

// Starts a Stripe-hosted Checkout session for one plan and redirects to it.
export default function CheckoutButton({ plan, interval = 'monthly', label = 'Subscribe', className }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, interval }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Could not start checkout. Please try again.');
      }
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start checkout. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={startCheckout}
        disabled={loading}
        className={className ?? 'w-full bg-teal text-white py-2.5 rounded-lg text-[0.88rem] font-medium hover:bg-teal-dark transition-colors disabled:opacity-60'}
      >
        {loading ? 'Opening secure checkout…' : label}
      </button>
      {error && (
        <p role="alert" className="text-[0.8rem] text-red-600 mt-2">{error}</p>
      )}
    </div>
  );
}
