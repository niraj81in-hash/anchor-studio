import Head from 'next/head';
import Link from 'next/link';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import { SITE } from '@/lib/config';

export default function CheckoutCancel() {
  return (
    <>
      <Head>
        <title>Checkout cancelled — {SITE.name}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <Nav />
      <section className="bg-warm min-h-screen pt-32 pb-20 px-[6%]">
        <div className="max-w-2xl mx-auto bg-white border border-rule rounded-xl p-10 text-center">
          <h1 className="font-serif text-[clamp(1.8rem,3.5vw,2.8rem)] text-ink tracking-tight">No charge was made.</h1>
          <p className="text-mid mt-4">
            Your checkout was cancelled. If you&apos;d like to talk it through first, book a free strategy call.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <a href={SITE.calendly} target="_blank" rel="noopener noreferrer"
               className="inline-block bg-teal text-white px-6 py-3 rounded-lg font-medium hover:bg-teal-dark transition-colors">
              Book a free call →
            </a>
            <Link href="/pricing" className="inline-block border border-rule text-ink px-6 py-3 rounded-lg font-medium">
              Back to pricing
            </Link>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
