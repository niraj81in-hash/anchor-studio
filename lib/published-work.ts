/**
 * Published work — pieces Anchor Studio wrote that a client has published.
 *
 * Kept separate from `lib/config.ts` (sample work) because every entry here is
 * real, live client work: the copy must only restate what the published piece
 * itself says, and every link must point at the client's live publication.
 */

export interface PublishedWork {
  /** URL segment for /work/[slug]. Lowercase letters, numbers and hyphens. */
  slug: string;
  /** Kind of piece, shown as a tag (e.g. "Player Spotlight"). */
  type: string;
  /** Title as published. */
  title: string;
  /** Short name of the featured subject, used in card copy and alt text. */
  subject: string;
  /** Who published it. */
  client: {
    name: string;
    shortName: string;
    url: string;
  };
  /** ISO date (YYYY-MM-DD) the client published it. */
  publishedOn: string;
  /** Byline as it appears in the published piece. */
  byline: string;
  /** One or two sentences for cards and meta descriptions. */
  summary: string;
  /** A few facts taken from the published piece, shown as a list. */
  highlights: string[];
  /** The client's live page for the piece. */
  articleUrl: string;
  /** The live flipbook embedded on the client's page. */
  flipbookUrl: string;
}

export const PUBLISHED_WORK: PublishedWork[] = [
  {
    slug: 'njscf-player-spotlight-gene-salomon',
    type: 'Player Spotlight',
    title: 'Player Spotlight: J. Eugene “Gene” Salomon',
    subject: 'Gene Salomon',
    client: {
      name: 'New Jersey State Chess Federation',
      shortName: 'NJSCF',
      url: 'https://njscf.org/',
    },
    publishedOn: '2026-12-13',
    byline: 'By Nivaan Shrivastava, GetAnchorStudio.com',
    summary:
      'An official NJ Chess Player Spotlight, written by Anchor Studio and published by the New Jersey State Chess Federation. It tells the story of Gene Salomon, from his early chess in Spain and Cuba to earning the US Chess Federation Life Master title at age 70.',
    highlights: [
      'Born in Spain in 1928, Gene competed at the highest levels in Spain and Cuba in the late 1940s and early 1950s.',
      'He earned the US Chess Federation Life Master title at age 70, with a peak rating of 2285.',
      'He has scored notable tournament victories against Grandmasters Arthur Bisguier and Robert Byrne, and is the last living player to have faced fourth World Champion Alexander Alekhine in a recorded game.',
      'He told his life story in a memoir, Sweet Memories: Family, Friends, Chess, and Sugar.',
    ],
    articleUrl: 'https://njscf.org/player-spotlight-gene-salomon/',
    flipbookUrl: 'https://heyzine.com/flip-book/ec94ee0688.html',
  },
];

/** Newest first. */
export function getPublishedWork(): PublishedWork[] {
  return [...PUBLISHED_WORK].sort((a, b) => b.publishedOn.localeCompare(a.publishedOn));
}

export function findPublishedWork(slug: string): PublishedWork | undefined {
  return PUBLISHED_WORK.find(w => w.slug === slug);
}

/** "2026-12-13" -> "December 13, 2026", without time-zone drift. */
export function formatPublishedDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Hosts we allow inside an <iframe>. The embed component refuses anything
 * else, so a typo or a bad edit can't frame an arbitrary site.
 */
export const ALLOWED_EMBED_HOSTS = ['heyzine.com'] as const;

export function isAllowedEmbedUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (ALLOWED_EMBED_HOSTS as readonly string[]).includes(parsed.hostname)
    );
  } catch {
    return false;
  }
}
