import Head from 'next/head';
import Link from 'next/link';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import { SITE } from '@/lib/config';

const PORTAL_URL = process.env.NEXT_PUBLIC_STRIPE_PORTAL_URL;
const ONBOARDING_URL = process.env.NEXT_PUBLIC_ONBOARDING_URL;

export default function CheckoutSuccess() {
  return (
    <>
      <Head>
        <title>Welcome aboard — {SITE.name}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <Nav />
      <section className="bg-warm min-h-screen pt-32 pb-20 px-[6%]">
        <div className="max-w-2xl mx-auto bg-white border border-rule rounded-xl p-10 text-center">
          <p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-3">Payment received</p>
          <h1 className="font-serif text-[clamp(1.8rem,3.5vw,2.8rem)] text-ink tracking-tight">Welcome to {SITE.name}.</h1>
          <p className="text-mid mt-4">
            Thanks for subscribing. Stripe has emailed your receipt, and we&apos;ve sent you a welcome email with next steps.
          </p>
          {ONBOARDING_URL && (
            <a href={ONBOARDING_URL} target="_blank" rel="noopener noreferrer"
               className="inline-block mt-6 bg-teal text-white px-6 py-3 rounded-lg font-medium hover:bg-teal-dark transition-colors">
              Start the onboarding questionnaire →
            </a>
          )}
          <p className="text-mid mt-4">
            Questions? Email <a className="text-teal" href={`mailto:${SITE.email}`}>{SITE.email}</a>.
          </p>
          {PORTAL_URL && (
            <p className="text-mid mt-4 text-[0.9rem]">
              You can update your card or cancel any time from the <a className="text-teal" href={PORTAL_URL}>billing portal</a>.
            </p>
          )}
          <Link href="/" className="inline-block mt-8 text-teal font-medium">Back to the homepage →</Link>
        </div>
      </section>
      <Footer />
    </>
  );
}
