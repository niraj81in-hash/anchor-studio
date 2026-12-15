import { useState } from 'react';
import Head from 'next/head';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import ChatBot from '@/components/ChatBot';
import CheckoutButton from '@/components/CheckoutButton';
import BillingToggle from '@/components/BillingToggle';
import OneTimeServices from '@/components/OneTimeServices';
import { formatPlanPrice, type BillingInterval } from '@/lib/pricing';
import { SITE, PRICING, ONE_TIME_SERVICES } from '@/lib/config';

export default function Pricing() {
  const [interval, setBillingInterval] = useState<BillingInterval>('monthly');
  return (
    <>
      <Head>
        <title>Pricing — Anchor Studio</title>
        <meta name="description" content="Founding-client pricing for chess organizations and education businesses. Subscribe monthly and cancel anytime, or book a free strategy call first." />
      </Head>
      <Nav />

      <section className="bg-warm min-h-screen pt-32 pb-20 px-[6%]">
        <div className="max-w-5xl mx-auto">
<p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-3">Founding-client pricing</p>
        <h1 className="font-serif text-[clamp(2rem,4vw,3.5rem)] text-ink tracking-tight">Simple monthly plans. Cancel anytime.</h1>
        <p className="text-mid mt-4 text-[1rem]">Founding-client rates are locked in for as long as you stay. Not sure which plan fits? Book a free 30-minute strategy call first.</p>

          {/* Plans */}
          <div className="mt-10"><BillingToggle value={interval} onChange={setBillingInterval} /></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-8">
            {PRICING.map(plan => {
              const display = formatPlanPrice(plan, interval);
              return (
              <div key={plan.name} data-testid={`plan-${plan.name}`}
                   className={`rounded-xl border p-7 flex flex-col relative ${plan.popular ? 'bg-ink border-ink' : 'bg-white border-rule'}`}>
                {plan.popular && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-teal text-white text-[0.68rem] font-semibold px-3 py-0.5 rounded-full uppercase tracking-wider whitespace-nowrap">
                    Most Popular
                  </span>
                )}
                <div className={`text-[0.72rem] font-semibold uppercase tracking-widest mb-2 ${plan.popular ? 'text-white/45' : 'text-mid'}`}>{plan.name}</div>
                {display && (
                  <>
                    <div className={`text-[2rem] font-serif font-medium mb-1 ${plan.popular ? 'text-white' : 'text-ink'}`}>{display.amount}</div>
                    <div className={`text-[0.85rem] mb-5 ${plan.popular ? 'text-white/60' : 'text-mid'}`}>{display.note}</div>
                  </>
                )}
                <ul className="flex flex-col gap-2 flex-1 mb-6">
                  {plan.features.map(f => (
                    <li key={f} className={`flex gap-2 items-start text-[0.85rem] ${plan.popular ? 'text-white/65' : 'text-mid'}`}>
                      <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[0.6rem] font-bold mt-0.5 flex-shrink-0 ${plan.popular ? 'bg-teal/30 text-teal-mid' : 'bg-teal-light text-teal'}`}>✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
                {plan.planId && <CheckoutButton plan={plan.planId} interval={interval} label={`Subscribe to ${plan.name} →`} />}
              </div>
              );
            })}
          </div>

          <OneTimeServices services={ONE_TIME_SERVICES} />

          {/* Calendly Embed */}
          <div className="mt-12 bg-white border border-rule rounded-xl p-8 text-center">
            <h2 className="font-serif text-[2rem] text-ink mb-4">Prefer to talk first? Book a free strategy call</h2>
            <p className="text-mid mb-6 max-w-md mx-auto">Let&apos;s discuss your content needs and goals. We&apos;ll walk through options and find the perfect fit for your business.</p>
            <div className="bg-warm border border-rule rounded-lg p-6 mb-6">
              <div className="text-[0.85rem] text-mid mb-4">What we&apos;ll cover:</div>
              <ul className="text-left max-w-sm mx-auto space-y-2">
                <li className="flex items-center gap-3">
                  <span className="w-5 h-5 bg-teal rounded-full flex items-center justify-center text-white text-[0.7rem] font-bold">✓</span>
                  Your business goals and content needs
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-5 h-5 bg-teal rounded-full flex items-center justify-center text-white text-[0.7rem] font-bold">✓</span>
                  Custom pricing options
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-5 h-5 bg-teal rounded-full flex items-center justify-center text-white text-[0.7rem] font-bold">✓</span>
                  Timeline and next steps
                </li>
              </ul>
            </div>
            <a href={SITE.calendly} target="_blank" rel="noopener noreferrer"
               className="inline-block bg-teal text-white px-8 py-4 rounded-lg text-[1rem] font-medium hover:bg-teal-dark transition-colors">
              Schedule Your Free Call →
            </a>
          </div>

          {/* FAQ */}
          <div className="mt-16">
            <h2 className="font-serif text-[1.8rem] text-ink tracking-tight mb-6">Common questions</h2>
            <div className="flex flex-col gap-4">
              {[
                { q: 'How does the discovery call work?', a: 'It&apos;s a free 30-minute conversation where we learn about your business, goals, and content needs. We&apos;ll discuss options and create a custom plan.' },
                { q: 'How fast is the first delivery?', a: 'First content batch within 24-48 hours of your onboarding questionnaire.' },
                { q: 'Do you work with chess clubs?', a: 'Yes — our Chess Club tier is purpose-built for clubs. Learn more on our dedicated chess club page at /chess-clubs.' },
                { q: 'Who writes the content?', a: 'Nivaan (Chess National Master) leads all content strategy and quality control. AI tools handle the draft; we ensure everything sounds authentically human.' },
              ].map(({ q, a }) => (
                <div key={q} className="bg-white border border-rule rounded-xl p-6">
                  <div className="font-medium text-ink mb-2">{q}</div>
                  <div className="text-mid text-[0.87rem] leading-relaxed">{a}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <ChatBot />
    </>
  );
}
