import React from 'react';
import { render, screen } from '@testing-library/react';
import FlipbookEmbed from '@/components/FlipbookEmbed';

const props = {
  src: 'https://heyzine.com/flip-book/ec94ee0688.html',
  title: 'Gene Salomon spotlight flipbook',
  fallbackUrl: 'https://njscf.org/player-spotlight-gene-salomon/',
  fallbackLabel: "Read it on NJSCF's site",
};

describe('FlipbookEmbed', () => {
  it('embeds the flipbook in a titled, lazy, sandboxed frame', () => {
    render(<FlipbookEmbed {...props} />);
    const frame = screen.getByTitle(props.title);
    expect(frame.tagName).toBe('IFRAME');
    expect(frame).toHaveAttribute('src', props.src);
    expect(frame).toHaveAttribute('loading', 'lazy');
    expect(frame).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    const sandbox = frame.getAttribute('sandbox') ?? '';
    expect(sandbox).toContain('allow-scripts');
    expect(sandbox).not.toContain('allow-top-navigation');
  });

  it('always shows a link to the article that opens in a new tab safely', () => {
    render(<FlipbookEmbed {...props} />);
    // The link sits under a working flipbook too, so it must not say the flipbook failed.
    expect(screen.queryByText(/not loading/i)).toBeNull();
    const link = screen.getByRole('link', { name: /Read it on NJSCF's site/ });
    expect(link).toHaveAttribute('href', props.fallbackUrl);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('refuses to frame a host that is not allowed', () => {
    const { container } = render(<FlipbookEmbed {...props} src="https://example.com/evil.html" />);
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('note')).toHaveTextContent("can't be shown");
    expect(screen.getByRole('link', { name: /Read it on NJSCF's site/ })).toBeInTheDocument();
  });
});
