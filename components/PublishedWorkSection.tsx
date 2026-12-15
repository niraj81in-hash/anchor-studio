import React from 'react';
import Link from 'next/link';
import { getPublishedWork, formatPublishedDate } from '@/lib/published-work';

/**
 * Homepage block listing work that clients have published.
 * Renders nothing when there is no published work yet.
 */
export default function PublishedWorkSection() {
  const items = getPublishedWork();
  if (items.length === 0) return null;

  return (
    <section className="bg-white py-20 px-[6%]" id="published">
      <div className="max-w-5xl mx-auto">
        <div className="reveal">
          <p className="text-[0.72rem] font-medium uppercase tracking-widest text-teal mb-2">Published work</p>
          <h2 className="font-serif text-[clamp(1.9rem,3vw,2.8rem)] text-ink tracking-tight">
            Now live with chess organizations.
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-6 mt-10">
          {items.map((work, i) => (
            <article
              key={work.slug}
              className="reveal bg-ink rounded-xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-3 gap-6 items-center"
              style={{ transitionDelay: `${i * 0.1}s` }}
            >
              <div className="lg:col-span-2">
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span className="text-[0.72rem] font-medium uppercase tracking-widest text-teal-mid bg-white/10 px-2 py-0.5 rounded">
                    {work.type}
                  </span>
                  <span className="text-[0.72rem] font-semibold text-white bg-teal px-2 py-0.5 rounded uppercase tracking-wider">
                    ★ Published by {work.client.shortName}
                  </span>
                </div>
                <h3 className="font-serif text-[1.4rem] text-white tracking-tight">{work.title}</h3>
                <p className="text-[0.92rem] text-white/60 leading-relaxed mt-3">{work.summary}</p>
                <p className="text-[0.78rem] text-white/40 mt-3">
                  {work.client.name} · {formatPublishedDate(work.publishedOn)}
                </p>
              </div>
              <div className="flex flex-col gap-3 lg:items-end">
                <Link
                  href={`/work/${work.slug}`}
                  className="bg-teal text-white text-center px-6 py-3 rounded-lg text-[0.9rem] font-medium hover:bg-teal-dark transition-colors"
                >
                  Read the flipbook →
                </Link>
                <a
                  href={work.articleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-center text-[0.85rem] text-white/60 hover:text-white transition-colors"
                >
                  See it on {work.client.shortName}&apos;s site
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
