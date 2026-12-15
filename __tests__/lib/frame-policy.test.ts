/**
 * Guard: the published-work page frames a Heyzine flipbook. If someone later
 * adds a site-wide Content-Security-Policy in next.config.js, it must still
 * allow heyzine.com in frame-src (or default-src), or the embed goes blank.
 */
import nextConfig from '../../next.config.js';

type Header = { key: string; value: string };
type HeaderRule = { source: string; headers: Header[] };

describe('site frame policy', () => {
  it('does not block the Heyzine flipbook embed on pages', async () => {
    const config = nextConfig as { headers?: () => Promise<HeaderRule[]> };
    const rules: HeaderRule[] = config.headers ? await config.headers() : [];
    const csps = rules
      .flatMap(r => r.headers)
      .filter(h => h.key.toLowerCase() === 'content-security-policy')
      .map(h => h.value);

    csps.forEach(csp => {
      const directives = Object.fromEntries(
        csp.split(';').map(d => d.trim()).filter(Boolean).map(d => {
          const [name, ...values] = d.split(/\s+/);
          return [name.toLowerCase(), values];
        }),
      ) as Record<string, string[]>;
      const frameSrc = directives['frame-src'] ?? directives['child-src'] ?? directives['default-src'];
      if (frameSrc) {
        expect(frameSrc.some(v => v === '*' || v.includes('heyzine.com'))).toBe(true);
      }
    });
  });
});
