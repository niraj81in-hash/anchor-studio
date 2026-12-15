import fs from 'fs';
import path from 'path';
import {
  PUBLISHED_WORK,
  getPublishedWork,
  findPublishedWork,
  formatPublishedDate,
  isAllowedEmbedUrl,
} from '@/lib/published-work';

describe('PUBLISHED_WORK data', () => {
  it('has at least the NJSCF Gene Salomon spotlight', () => {
    const gene = findPublishedWork('njscf-player-spotlight-gene-salomon');
    expect(gene).toBeDefined();
    expect(gene!.client.shortName).toBe('NJSCF');
    expect(gene!.publishedOn).toBe('2026-12-13');
    expect(gene!.articleUrl).toBe('https://njscf.org/player-spotlight-gene-salomon/');
    expect(gene!.flipbookUrl).toBe('https://heyzine.com/flip-book/ec94ee0688.html');
    expect(gene!.byline).toContain('Nivaan Shrivastava');
  });

  it('uses unique, URL-safe slugs', () => {
    const slugs = PUBLISHED_WORK.map(w => w.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    slugs.forEach(s => expect(s).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/));
  });

  it.each(PUBLISHED_WORK.map(w => [w.slug, w]))('%s has valid links, date and copy', (_slug, w) => {
    const work = w as (typeof PUBLISHED_WORK)[number];
    for (const url of [work.articleUrl, work.flipbookUrl, work.client.url]) {
      expect(new URL(url).protocol).toBe('https:');
    }
    expect(isAllowedEmbedUrl(work.flipbookUrl)).toBe(true);
    expect(work.publishedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(work.publishedOn))).toBe(false);
    expect(work.title.trim()).not.toBe('');
    expect(work.summary.length).toBeLessThanOrEqual(320); // fits a meta description
    expect(work.highlights.length).toBeGreaterThan(0);
  });

  it('is listed in the sitemap', () => {
    const sitemap = fs.readFileSync(path.join(process.cwd(), 'public/sitemap.xml'), 'utf8');
    PUBLISHED_WORK.forEach(w => {
      expect(sitemap).toContain(`<loc>https://www.getanchorstudio.com/work/${w.slug}</loc>`);
    });
  });
});

describe('getPublishedWork', () => {
  it('returns newest first without mutating the source list', () => {
    const before = PUBLISHED_WORK.map(w => w.slug);
    const sorted = getPublishedWork();
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i - 1].publishedOn >= sorted[i].publishedOn).toBe(true);
    }
    expect(PUBLISHED_WORK.map(w => w.slug)).toEqual(before);
  });
});

describe('findPublishedWork', () => {
  it('returns undefined for an unknown slug', () => {
    expect(findPublishedWork('does-not-exist')).toBeUndefined();
  });
});

describe('formatPublishedDate', () => {
  it('formats an ISO date without shifting the day', () => {
    expect(formatPublishedDate('2026-12-13')).toBe('December 13, 2026');
    expect(formatPublishedDate('2026-01-01')).toBe('January 1, 2026');
  });
});

describe('isAllowedEmbedUrl', () => {
  it('allows https Heyzine flipbooks', () => {
    expect(isAllowedEmbedUrl('https://heyzine.com/flip-book/ec94ee0688.html')).toBe(true);
  });

  it.each([
    ['http (not https)', 'http://heyzine.com/flip-book/ec94ee0688.html'],
    ['another host', 'https://example.com/flip-book/ec94ee0688.html'],
    ['a look-alike host', 'https://heyzine.com.evil.example/flip-book/x.html'],
    ['a javascript: URL', 'javascript:alert(1)'],
    ['garbage', 'not a url'],
  ])('rejects %s', (_label, url) => {
    expect(isAllowedEmbedUrl(url)).toBe(false);
  });
});
