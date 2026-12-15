import React from 'react';
import { render, screen, within } from '@testing-library/react';
import PublishedWorkSection from '@/components/PublishedWorkSection';
import { PUBLISHED_WORK } from '@/lib/published-work';

describe('PublishedWorkSection', () => {
  it('renders an anchored section with a card per published piece', () => {
    const { container } = render(<PublishedWorkSection />);
    expect(container.querySelector('section#published')).not.toBeNull();
    expect(screen.getAllByRole('article')).toHaveLength(PUBLISHED_WORK.length);
  });

  it('shows the Gene Salomon spotlight with credit, date and both links', () => {
    render(<PublishedWorkSection />);
    const card = screen.getByRole('article');
    expect(within(card).getByRole('heading', { name: /Gene.*Salomon/ })).toBeInTheDocument();
    expect(within(card).getByText(/Published by NJSCF/)).toBeInTheDocument();
    expect(within(card).getByText(/New Jersey State Chess Federation · December 13, 2026/)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /Read the flipbook/ }))
      .toHaveAttribute('href', '/work/njscf-player-spotlight-gene-salomon');
    const external = within(card).getByRole('link', { name: /See it on NJSCF's site/ });
    expect(external).toHaveAttribute('href', 'https://njscf.org/player-spotlight-gene-salomon/');
    expect(external).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });
});
