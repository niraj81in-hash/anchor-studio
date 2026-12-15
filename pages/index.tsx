import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import PublishedWorkSection from '@/components/PublishedWorkSection';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import ChatBot from '@/components/ChatBot';
import CheckoutButton from '@/components/CheckoutButton';
import BillingToggle from '@/components/BillingToggle';
import { formatPlanPrice, type BillingInterval } from '@/lib/pricing';
import Icon from '@/components/Icon';
import { useReveal } from '@/components/useReveal';
import { SITE, SERVICES, PRICING, HOW_IT_WORKS, PORTFOLIO_SAMPLES, POSITIONING, NICHES, THE_PROBLEM, PRESS, TESTIMONIALS } from '@/lib/config';

export default function Home() {
  useReveal();
  const [interval, setBillingInterval] = useState<BillingInterval>('monthly');

  return (
    <>
      <Head>
        <title>Anchor Studio — Content Strategy for Chess Organizations</title>
        <meta name="description" content="Done-for-you newsletters, tournament recaps, and enrollment content for chess clubs, academies, and education businesses — by a Chess National Master. Featured in US Chess." />
        <meta property="og:title" content="Anchor Studio — Content Strategy for Chess Organizations" />
        <meta property="og:description" content="Newsletters, tournament recaps, and enrollment content built for chess organizations — by a National Master, featured in US Chess." />
        <meta property="og:url" content={SITE.domain} />
      </Head>

      <Nav />

      {/* ── HERO ──────────────────────────────────────────────────── */}
      <section className="min-h-screen bg-ink flex flex-col justify-center px-[6%] pt-24 pb-20 relative overflow-hidden chess-pattern">
        {/* Radial glow */}
        <div className="absolute right-[-10%] top-[15%] w-[580px] h-[580px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(13,127,106,0.22) 0%, transparent 70%)' }} />

        <div className="relative z-10 max-w-3xl">
          <h1 className="font-serif text-[clamp(2.6rem,5.5vw,5rem)] leading-[1.06] text-white tracking-tight">
            Content strategy for chess —<br />
            <em className="text-teal-mid not-italic">by someone who actually plays.</em>
          </h1>

          <p className="text-[1.05rem] text-white/60 max-w-lg mt-5 leading-relaxed">
            I&apos;m Nivaan, a Chess National Master building content systems for chess organizations and education businesses. Done-for-you newsletters, tournament recaps, and enrollment content — powered by chess thinking and AI acceleration.
          </p>

          <div className="flex flex-wrap gap-4 mt-8">
            <a href={SITE.calendly} target="_blank" rel="noopener noreferrer"
               className="bg-teal text-white px-7 py-3.5 rounded-lg text-[0.92rem] font-medium hover:bg-teal-dark transition-colors">
              Book a free discovery call
            </a>
            <Link href="#portfolio"
               className="text-white/80 border border-white/20 px-7 py-3.5 rounded-lg text-[0.92rem] font-medium hover:border-white/50 hover:text-white transition-colors">
              See sample work
            </Link>
          </div>

          {/* Credibility strip — two metrics, then the credential on its own terms */}
          <div className="flex flex-wrap items-center gap-x-10 gap-y-6 mt-14 pt-10 border-t border-white/10">
            {[
              { n: '72hrs', l: 'First delivery' },
              { n: '15min', l: 'Monthly time on your end' },
            ].map(({ n, l }) => (
              <div key={l}>
                <div className="font-serif text-[2rem] text-white leading-none">{n}</div>
                <div className="text-[0.7rem] text-white/45 mt-1 uppercase tracking-widest">{l}</div>
              </div>
            ))}
            <div className="flex items-center gap-3 sm:pl-10 sm:border-l border-white/10">
              <span className="text-[2.1rem] text-teal-mid leading-none" aria-hidden="true">♞</span>
              <div>
                <div className="text-white font-medium text-[0.95rem] leading-tight">National Master</div>
                <div className="text-white/45 text-[0.78rem] mt-0.5">USCF-rated · chess fluency built in</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── THE PROBLEM ───────────────────────────────────────────── */}
      <section className="bg-white py-20 px-[6%]">
        <div className="max-w-4xl mx-auto text-center reveal">
          <h2 className="font-serif text-[clamp(1.9rem,3vw,2.8rem)] text-ink tracking-tight mb-6">
            You&apos;re great at teaching chess.<br />
            <em className="text-teal-mid not-italic">Content falls through the cracks.</em>
          </h2>
          <p className="text-[1.1rem] text-mid leading-relaxed mb-10 max-w-3xl mx-auto">
            {THE_PROBLEM.description}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
            {THE_PROBLEM.painPoints.map((point, i) => (
              <div key={i} className="text-left p-4 bg-warm rounded-lg border border-rule">
                <div className="text-[0.9rem] text-ink">{point}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SERVICES ──────────────────────────────────────────────── */}
      <section className="bg-warm py-20 px-[6%]" id="services">
        <div className="max-w-5xl mx-auto">
          <div className="reveal">
            <p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-2">What I deliver</p>
            <h2 className="font-serif text-[clamp(1.9rem,3vw,2.8rem)] text-ink tracking-tight">Three done-for-you services.</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-rule border border-rule rounded-xl overflow-hidden mt-10 reveal" style={{ transitionDelay: '0.1s' }}>
            {SERVICES.map(s => (
              <div key={s.name} className="bg-white p-7 hover:bg-[#fafaf8] transition-colors">
                <div className="w-10 h-10 rounded-lg bg-teal-light flex items-center justify-center mb-4">
                  <Icon name={s.icon} className="w-5 h-5 text-teal" />
                </div>
                <div className="font-medium text-[0.95rem] text-ink mb-2">{s.name}</div>
                <div className="text-[0.85rem] text-mid leading-relaxed mb-4">{s.description}</div>
                <a href={SITE.calendly} target="_blank" rel="noopener noreferrer"
                   className="text-teal text-[0.9rem] font-medium hover:text-teal-dark transition-colors">
                  Get founding-client pricing →
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────────── */}
      <section className="bg-white py-20 px-[6%]" id="how">
        <div className="max-w-5xl mx-auto">
          <div className="reveal">
            <p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-2">How it works</p>
            <h2 className="font-serif text-[clamp(1.9rem,3vw,2.8rem)] text-ink tracking-tight">From brief to published in 72 hours.</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mt-10">
            {HOW_IT_WORKS.map((step, i) => (
              <div key={step.num} className="reveal" style={{ transitionDelay: `${i * 0.1}s` }}>
                <div className="font-serif text-[3rem] text-teal-light leading-none mb-3">{step.num}</div>
                <div className="font-medium text-[0.95rem] mb-2">{step.title}</div>
                <div className="text-[0.85rem] text-mid leading-relaxed">{step.body}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── POSITIONING ───────────────────────────────────────────── */}
      <section className="bg-warm py-20 px-[6%]">
        <div className="max-w-5xl mx-auto">
          <div className="reveal">
            <p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-2">Why work with me</p>
            <h2 className="font-serif text-[clamp(1.9rem,3vw,2.8rem)] text-ink tracking-tight">Agency results. Not agency prices.</h2>
          </div>
          <div className="bg-white border border-rule rounded-xl p-8 mt-8 reveal" style={{ transitionDelay: '0.1s' }}>
            <p className="text-[1.05rem] text-ink leading-relaxed mb-8">{POSITIONING.paragraph}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {POSITIONING.features.map((feature, i) => (
                <div key={feature.title} className="text-center">
                  <div className="w-11 h-11 rounded-lg bg-teal-light flex items-center justify-center mb-3 mx-auto">
                    <Icon name={feature.icon} className="w-5 h-5 text-teal" />
                  </div>
                  <div className="font-medium text-[0.95rem] text-ink mb-2">{feature.title}</div>
                  <div className="text-[0.85rem] text-mid leading-relaxed">{feature.description}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── ABOUT / FOUNDER ───────────────────────────────────────── */}
      <section className="bg-white py-20 px-[6%]">
        <div className="max-w-4xl mx-auto">
          <div className="reveal text-center mb-12">
            <div className="text-6xl mb-6">♛</div>
            <h2 className="font-serif text-[clamp(1.9rem,3vw,2.8rem)] text-ink tracking-tight mb-6">
              Why a National Master builds content systems
            </h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
            <div className="lg:col-span-2 reveal">
              <p className="text-[1.05rem] text-ink leading-relaxed mb-6">
                As a Chess National Master, I think in systems and sequences — it&apos;s how my brain works from competitive chess, and it&apos;s how I approach your content calendar.
              </p>
              <p className="text-[1.05rem] text-mid leading-relaxed mb-6">
                I started Anchor Studio because I saw chess organizations struggling with content that actually reaches parents and builds community. You&apos;re great at teaching chess, but newsletters get delayed, tournament recaps never get written, and social media sits silent.
              </p>
              <p className="text-[1.05rem] text-mid leading-relaxed">
                I use AI-accelerated workflows that let me deliver agency-quality work at solo-operator speed. Founding clients get my lowest rates, locked in permanently, and direct access to me for everything.
              </p>
            </div>
            <div className="reveal" style={{ transitionDelay: '0.2s' }}>
              <div className="bg-warm border border-rule rounded-xl p-6 text-center">
                <div className="text-3xl mb-3">♛</div>
                <div className="font-medium text-ink mb-2">Nivaan</div>
                <div className="text-[0.9rem] text-mid">Chess National Master</div>
                <div className="text-[0.9rem] text-mid">Edison, NJ</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── PROOF: PRESS + TESTIMONIAL ────────────────────────────── */}
      <section className="bg-warm py-20 px-[6%]">
        <div className="max-w-4xl mx-auto">
          <div className="reveal text-center">
            <p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-3">{PRESS.label}</p>
            <a href={PRESS.url} target="_blank" rel="noopener noreferrer"
               className="inline-flex flex-col items-center gap-1 group">
              <span className="font-serif text-[clamp(1.6rem,3vw,2.2rem)] text-ink tracking-tight group-hover:text-teal transition-colors">{PRESS.outlet}</span>
              <span className="text-[0.85rem] text-mid max-w-md">{PRESS.blurb} <span className="text-teal">→</span></span>
            </a>
          </div>
          {TESTIMONIALS.map(t => (
            <figure key={t.author} className="reveal mt-10 bg-white border border-rule rounded-xl p-8 sm:p-10" style={{ transitionDelay: '0.1s' }}>
              <blockquote className="font-serif text-[1.15rem] text-ink leading-relaxed">&ldquo;{t.quote}&rdquo;</blockquote>
              <figcaption className="mt-5 text-[0.9rem] text-mid">— {t.author}, <span className="text-ink">{t.role}</span></figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ── PUBLISHED WORK ─────────────────────────────────────────── */}
      <PublishedWorkSection />

      {/* ── PORTFOLIO / SAMPLE WORK ───────────────────────────────── */}
      <section className="bg-white py-20 px-[6%]" id="portfolio">
        <div className="max-w-5xl mx-auto">
          <div className="reveal">
            <p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-2">Sample work</p>
            <h2 className="font-serif text-[clamp(1.9rem,3vw,2.8rem)] text-ink tracking-tight text-center">Content I&apos;ve created for chess and education clients.</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-10">
            {[...PORTFOLIO_SAMPLES].sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0)).map((sample, i) => (
              <div key={sample.title} className="reveal bg-warm border border-rule rounded-xl p-6" style={{ transitionDelay: `${i * 0.1}s` }}>
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span className="text-[0.75rem] font-medium text-teal bg-teal-light px-2 py-0.5 rounded uppercase tracking-wider">{sample.type}</span>
                  {sample.sourceLabel && (
                    <span className="text-[0.72rem] font-semibold text-white bg-teal px-2 py-0.5 rounded uppercase tracking-wider">★ {sample.sourceLabel}</span>
                  )}
                </div>
                <div className="font-medium text-[0.95rem] text-ink mb-3">{sample.title}</div>
                <div className="text-[0.85rem] text-mid leading-relaxed mb-4">{sample.excerpt}</div>
                <Link href={`/samples/${sample.slug}`} className="text-teal text-[0.9rem] font-medium hover:text-teal-dark transition-colors">
                  Read full sample →
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── WHO I WORK WITH ───────────────────────────────────────── */}
      <section className="bg-warm py-20 px-[6%]">
        <div className="max-w-5xl mx-auto">
          <div className="reveal">
            <p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-2">Who I work with</p>
            <h2 className="font-serif text-[clamp(1.9rem,3vw,2.8rem)] text-ink tracking-tight">Built for two kinds of clients.</h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8">
            {NICHES.map((niche, i) => (
              <div key={niche.label} className="reveal bg-white border border-rule rounded-xl p-8" style={{ transitionDelay: `${i * 0.1}s` }}>
                <div className="font-medium text-[1.1rem] text-ink mb-3">{niche.label}</div>
                <div className="text-[0.95rem] text-mid leading-relaxed">{niche.note}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING ───────────────────────────────────────────────── */}
      <section className="bg-white py-20 px-[6%]" id="pricing">
        <div className="max-w-5xl mx-auto">
          <div className="reveal">
            <p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-2">Founding-client pricing</p>
            <h2 className="font-serif text-[clamp(1.9rem,3vw,2.8rem)] text-ink tracking-tight">Limited spots available.</h2>
            <p className="text-mid mt-3">These are founding-client rates — locked in permanently for early clients. Email sequence buildout and custom projects quoted separately.</p>
            <div className="mt-6"><BillingToggle value={interval} onChange={setBillingInterval} /></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-10 reveal" style={{ transitionDelay: '0.1s' }}>
            {PRICING.map(plan => {
              const display = formatPlanPrice(plan, interval);
              return (
              <div key={plan.name} className={`rounded-xl border p-7 flex flex-col relative transition-all hover:-translate-y-0.5 ${plan.popular ? 'bg-ink border-ink' : 'bg-warm border-rule hover:border-teal-mid'}`}>
                {plan.popular && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-teal text-white text-[0.68rem] font-semibold px-3 py-0.5 rounded-full uppercase tracking-wider whitespace-nowrap">
                    Most Popular
                  </span>
                )}
                <div className={`text-[0.72rem] font-semibold uppercase tracking-widest mb-2 ${plan.popular ? 'text-white/45' : 'text-mid'}`}>{plan.name}</div>
                {display && (
                  <div className={`text-[2rem] font-serif font-medium mb-1 ${plan.popular ? 'text-white' : 'text-ink'}`}>{display.amount}</div>
                )}
                <div className={`text-[0.9rem] mb-5 ${plan.popular ? 'text-white/70' : 'text-mid'}`}>{display ? `Founding-client rate. ${display.note}` : 'Founding-client rate — book a call for your quote.'}</div>
                <hr className={`border-t mb-5 ${plan.popular ? 'border-white/12' : 'border-rule'}`} />
                <ul className="flex flex-col gap-2 flex-1 mb-6">
                  {plan.features.map(f => (
                    <li key={f} className={`flex gap-2 items-start text-[0.85rem] ${plan.popular ? 'text-white/65' : 'text-mid'}`}>
                      <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[0.6rem] font-bold mt-0.5 flex-shrink-0 ${plan.popular ? 'bg-teal/30 text-teal-mid' : 'bg-teal-light text-teal'}`}>✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
                {plan.planId ? (
                  <>
                    <CheckoutButton
                      plan={plan.planId}
                      interval={interval}
                      label={`Subscribe to ${plan.name} →`}
                      className={`w-full block text-center py-2.5 rounded-lg text-[0.88rem] font-medium transition-colors disabled:opacity-60 ${plan.popular ? 'bg-teal text-white hover:bg-teal-dark' : 'border border-rule text-ink hover:bg-ink hover:text-white hover:border-ink'}`}
                    />
                    <a href={SITE.calendly} target="_blank" rel="noopener noreferrer"
                       className={`block text-center mt-3 text-[0.8rem] ${plan.popular ? 'text-white/60 hover:text-white' : 'text-mid hover:text-ink'}`}>
                      Questions first? Book a free call
                    </a>
                  </>
                ) : (
                  <a href={SITE.calendly} target="_blank" rel="noopener noreferrer"
                     className={`block text-center py-2.5 rounded-lg text-[0.88rem] font-medium transition-colors ${plan.popular ? 'bg-teal text-white hover:bg-teal-dark' : 'border border-rule text-ink hover:bg-ink hover:text-white hover:border-ink'}`}>
                    Get founding-client pricing →
                  </a>
                )}
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ────────────────────────────────────────────── */}
      <section className="bg-teal py-20 px-[6%] text-center">
        <h2 className="font-serif text-[clamp(1.8rem,3vw,2.8rem)] text-white tracking-tight">Let&apos;s start with a conversation.</h2>
        <p className="text-white/70 mt-4 max-w-md mx-auto">Free 30-minute call. No pitch, no pressure. If I can help, I&apos;ll tell you how. If I can&apos;t, I&apos;ll tell you that too.</p>
        <a href={SITE.calendly} target="_blank" rel="noopener noreferrer"
           className="inline-block mt-8 bg-white text-teal px-8 py-3.5 rounded-lg text-[0.92rem] font-medium hover:bg-teal-light transition-colors">
          Book your free discovery call →
        </a>
      </section>

      <Footer />
      <ChatBot />
    </>
  );
}
