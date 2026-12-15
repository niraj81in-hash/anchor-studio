import { QUARTERLY_DISCOUNT, type BillingInterval } from '@/lib/pricing';

interface Props {
  value: BillingInterval;
  onChange: (value: BillingInterval) => void;
}

// Monthly / quarterly switch shown above the plan cards.
export default function BillingToggle({ value, onChange }: Props) {
  const options: { id: BillingInterval; label: string }[] = [
    { id: 'monthly', label: 'Monthly' },
    { id: 'quarterly', label: `Quarterly · save ${Math.round(QUARTERLY_DISCOUNT * 100)}%` },
  ];
  return (
    <div role="radiogroup" aria-label="Billing period" className="inline-flex bg-warm border border-rule rounded-full p-1">
      {options.map(o => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`px-4 py-1.5 rounded-full text-[0.82rem] font-medium transition-colors ${value === o.id ? 'bg-ink text-white' : 'text-mid hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
