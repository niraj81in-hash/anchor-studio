import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import type { GetStaticPaths, GetStaticProps } from 'next';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import ChatBot from '@/components/ChatBot';
import FlipbookEmbed from '@/components/FlipbookEmbed';
import { SITE } from '@/lib/config';
import { PUBLISHED_WORK, findPublishedWork, formatPublishedDate, type PublishedWork } from '@/lib/published-work';

interface Props {
  work: PublishedWork;
}

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: PUBLISHED_WORK.map(w => ({ params: { slug: w.slug } })),
  fallback: false,
});

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  const slug = typeof params?.slug === 'string' ? params.slug : '';
  const work = findPublishedWork(slug);
  if (!work) return { notFound: true };
  return { props: { work } };
};

export default function PublishedWorkPage({ work }: Props) {
  const pageTitle = `${work.title} — Published by ${work.client.shortName} — Anchor Studio`;
  const canonical = `${SITE.domain}/work/${work.slug}`;

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={work.summary} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={work.summary} />
        <meta property="og:url" content={canonical} />
        <link rel="canonical" href={canonical} />
      </Head>
      <Nav />

      {/* ── HEADER ─────────────────────────────────────────────────── */}
      <section className="bg-ink pt-32 pb-16 px-[6%]">
        <div className="max-w-4xl mx-auto">
          <Link
            href="/#published"
            className="text-teal-mid text-[0.85rem] hover:text-white transition-colors mb-6 inline-block"
          >
            ← Back to published work
          </Link>
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            <span className="text-[0.72rem] font-medium uppercase tracking-widest text-teal-mid bg-white/10 px-2 py-1 rounded">
              {work.type}
            </span>
            <span className="text-[0.72rem] font-semibold text-white bg-teal px-2 py-1 rounded uppercase tracking-wider">
              ★ Published by {work.client.shortName}
            </span>
          </div>
          <h1 className="font-serif text-[clamp(1.8rem,4vw,3rem)] text-white tracking-tight mt-4 max-w-3xl">
            {work.title}
          </h1>
          <p className="text-white/55 mt-4 text-[1rem] leading-relaxed max-w-2xl">{work.summary}</p>
          <p className="text-white/40 mt-4 text-[0.85rem]">
            {work.byline} · Published by the{' '}
            <a href={work.client.url} target="_blank" rel="noopener noreferrer" className="text-teal-mid hover:text-white transition-colors">
              {work.client.name}
            </a>{' '}
            on {formatPublishedDate(work.publishedOn)}
          </p>
        </div>
      </section>

      {/* ── FLIPBOOK ───────────────────────────────────────────────── */}
      <section className="bg-warm py-16 px-[6%]">
        <div className="max-w-5xl mx-auto">
          <FlipbookEmbed
            src={work.flipbookUrl}
            title={`${work.title} flipbook`}
            fallbackUrl={work.articleUrl}
            fallbackLabel={`Read it on ${work.client.shortName}'s site`}
          />
        </div>
      </section>

      {/* ── HIGHLIGHTS ─────────────────────────────────────────────── */}
      <section className="bg-white py-16 px-[6%]">
        <div className="max-w-3xl mx-auto">
          <p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-2">From the spotlight</p>
          <h2 className="font-serif text-[clamp(1.5rem,2.5vw,2.1rem)] text-ink tracking-tight">
            About {work.subject}
          </h2>
          <ul className="mt-6 flex flex-col gap-3">
            {work.highlights.map(h => (
              <li key={h} className="flex gap-3 text-[0.95rem] text-mid leading-relaxed">
                <span className="text-teal" aria-hidden="true">♟</span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-4 mt-8">
            <a
              href={work.articleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-teal text-white px-6 py-3 rounded-lg text-[0.9rem] font-medium hover:bg-teal-dark transition-colors"
            >
              Read it on {work.client.shortName}&apos;s site →
            </a>
            <a
              href={work.flipbookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="border border-rule text-ink px-6 py-3 rounded-lg text-[0.9rem] font-medium hover:bg-ink hover:text-white hover:border-ink transition-colors"
            >
              Open the flipbook full screen
            </a>
          </div>
        </div>
      </section>

      {/* ── CTA ─────────────────────────────────────────────────────── */}
      <section className="bg-teal py-20 px-[6%] text-center">
        <h2 className="font-serif text-[clamp(1.8rem,3vw,2.8rem)] text-white tracking-tight">
          Want a spotlight like this for your players?
        </h2>
        <p className="text-white/70 mt-4 max-w-md mx-auto">
          Book a free 30-minute strategy call. No pitch, no pressure — just a conversation about your content goals.
        </p>
        <div className="flex flex-wrap gap-4 justify-center mt-8">
          <a
            href={SITE.calendly}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-white text-teal px-8 py-3.5 rounded-lg text-[0.92rem] font-medium hover:bg-teal-light transition-colors"
          >
            Book your free discovery call →
          </a>
          <Link
            href="/#portfolio"
            className="border border-white/40 text-white px-8 py-3.5 rounded-lg text-[0.92rem] font-medium hover:border-white hover:bg-white/10 transition-colors"
          >
            See sample work
          </Link>
        </div>
      </section>

      <Footer />
      <ChatBot />
    </>
  );
}
