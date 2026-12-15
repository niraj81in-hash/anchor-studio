import React from 'react';
import { render, screen } from '@testing-library/react';
import PublishedWorkPage, { getStaticPaths, getStaticProps } from '@/pages/work/[slug]';
import { PUBLISHED_WORK, findPublishedWork } from '@/lib/published-work';

// Site chrome is covered elsewhere; stub it so this test stays on the page body.
jest.mock('@/components/Nav', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/Footer', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ChatBot', () => ({ __esModule: true, default: () => null }));

const SLUG = 'njscf-player-spotlight-gene-salomon';

describe('/work/[slug] data loading', () => {
  it('pre-renders one path per published piece and nothing else', async () => {
    const result = await getStaticPaths({});
    expect(result.fallback).toBe(false);
    expect(result.paths).toEqual(PUBLISHED_WORK.map(w => ({ params: { slug: w.slug } })));
  });

  it('loads the piece for a known slug', async () => {
    const result = await getStaticProps({ params: { slug: SLUG } });
    expect(result).toEqual({ props: { work: findPublishedWork(SLUG) } });
  });

  it('returns notFound for an unknown or missing slug', async () => {
    expect(await getStaticProps({ params: { slug: 'nope' } })).toEqual({ notFound: true });
    expect(await getStaticProps({})).toEqual({ notFound: true });
  });
});

describe('/work/[slug] page', () => {
  const work = findPublishedWork(SLUG)!;

  it('shows the title, byline, NJSCF credit and publish date', () => {
    render(<PublishedWorkPage work={work} />);
    expect(screen.getByRole('heading', { level: 1, name: work.title })).toBeInTheDocument();
    expect(screen.getByText(/By Nivaan Shrivastava/)).toHaveTextContent('December 13, 2026');
    expect(screen.getByRole('link', { name: 'New Jersey State Chess Federation' }))
      .toHaveAttribute('href', 'https://njscf.org/');
  });

  it('embeds the live flipbook', () => {
    render(<PublishedWorkPage work={work} />);
    expect(screen.getByTitle(`${work.title} flipbook`)).toHaveAttribute('src', work.flipbookUrl);
  });

  it('lists every highlight and links to the NJSCF article and flipbook', () => {
    render(<PublishedWorkPage work={work} />);
    work.highlights.forEach(h => expect(screen.getByText(h)).toBeInTheDocument());
    const articleLinks = screen.getAllByRole('link', { name: /Read it on NJSCF's site/ });
    articleLinks.forEach(l => expect(l).toHaveAttribute('href', work.articleUrl));
    expect(screen.getByRole('link', { name: /Open the flipbook full screen/ }))
      .toHaveAttribute('href', work.flipbookUrl);
  });
});
