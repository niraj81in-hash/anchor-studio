import React from 'react';
import { isAllowedEmbedUrl } from '@/lib/published-work';

interface Props {
  /** Live flipbook URL. Must be https on an allowed host (see lib/published-work). */
  src: string;
  /** Accessible name for the frame, e.g. "Player Spotlight: Gene Salomon flipbook". */
  title: string;
  /** Where readers can find the piece if the embed doesn't load. */
  fallbackUrl: string;
  fallbackLabel: string;
}

/**
 * Embeds a live Heyzine flipbook. Always renders a plain link underneath so the
 * piece is still reachable if the frame is blocked or slow to load.
 */
export default function FlipbookEmbed({ src, title, fallbackUrl, fallbackLabel }: Props) {
  const allowed = isAllowedEmbedUrl(src);

  return (
    <figure className="w-full">
      {allowed ? (
        <div className="relative w-full overflow-hidden rounded-xl border border-rule bg-ink aspect-[3/4] sm:aspect-[4/3]">
          <iframe
            src={src}
            title={title}
            loading="lazy"
            allow="fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            className="absolute inset-0 h-full w-full border-0"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-rule bg-warm p-8 text-center text-mid" role="note">
          The flipbook can&apos;t be shown here.
        </div>
      )}
      <figcaption className="mt-3 text-center text-[0.85rem] text-mid">
        Flipbook not loading?{' '}
        <a
          href={fallbackUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-teal font-medium hover:text-teal-dark transition-colors"
        >
          {fallbackLabel} →
        </a>
      </figcaption>
    </figure>
  );
}
