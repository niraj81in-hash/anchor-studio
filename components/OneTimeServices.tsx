import { useState } from 'react';
import type { OneTimeService } from '@/types';
import { SITE } from '@/lib/config';
import { MAX_SERVICE_QUANTITY, RUSH_SURCHARGE, formatUsdCents, serviceTotalCents } from '@/lib/pricing';

function ServiceCard({ service }: { service: OneTimeService }) {
  const [quantity, setQuantity] = useState(1);
  const [rush, setRush] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const priced = typeof service.price === 'number' && service.price > 0;

  async function buy() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/checkout-service', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service: service.id, quantity, rush }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error || 'Could not start checkout. Please try again.');
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start checkout. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div data-testid={`service-${service.id}`} className="bg-white border border-rule rounded-xl p-6 flex flex-col">
      <div className="font-medium text-ink">{service.name}</div>
      <div className="text-mid text-[0.85rem] mt-1 flex-1">{service.description}</div>
      {priced ? (
        <>
          <div className="font-serif text-[1.5rem] text-ink mt-4">{formatUsdCents((service.price as number) * 100)} <span className="text-[0.8rem] text-mid font-sans">each</span></div>
          <div className="flex items-center gap-3 mt-3 text-[0.85rem] text-mid">
            <label className="flex items-center gap-2">
              Qty
              <select
                aria-label={`Quantity for ${service.name}`}
                value={quantity}
                onChange={e => setQuantity(Number(e.target.value))}
                className="border border-rule rounded px-2 py-1 bg-white text-ink"
              >
                {Array.from({ length: MAX_SERVICE_QUANTITY }, (_, i) => i + 1).map(n => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={rush} onChange={e => setRush(e.target.checked)} aria-label={`Rush delivery for ${service.name}`} />
              Rush (+{Math.round(RUSH_SURCHARGE * 100)}%)
            </label>
          </div>
          <button
            type="button"
            onClick={buy}
            disabled={loading}
            className="mt-4 w-full bg-teal text-white py-2.5 rounded-lg text-[0.88rem] font-medium hover:bg-teal-dark transition-colors disabled:opacity-60"
          >
            {loading ? 'Opening secure checkout…' : `Buy now · ${formatUsdCents(serviceTotalCents(service.price as number, quantity, rush))}`}
          </button>
          {error && <p role="alert" className="text-[0.8rem] text-red-600 mt-2">{error}</p>}
        </>
      ) : (
        <a href={SITE.calendly} target="_blank" rel="noopener noreferrer"
           className="mt-4 block text-center border border-rule text-ink py-2.5 rounded-lg text-[0.88rem] font-medium hover:bg-ink hover:text-white transition-colors">
          Ask for a price
        </a>
      )}
    </div>
  );
}

export default function OneTimeServices({ services }: { services: OneTimeService[] }) {
  if (services.length === 0) return null;
  return (
    <div className="mt-16">
      <h2 className="font-serif text-[1.8rem] text-ink tracking-tight">One-time pieces</h2>
      <p className="text-mid mt-2 text-[0.95rem]">No subscription needed. Buy a single piece, or several, and add rush delivery if you need it sooner. Need something bigger? Book a call and we&apos;ll send you a custom quote.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-6">
        {services.map(s => <ServiceCard key={s.id} service={s} />)}
      </div>
    </div>
  );
}
