/**
 * @jest-environment node
 */
import { getPriceId, getSiteUrl, getStripe, isPlanId, resetStripeClientForTests } from '@/lib/stripe';

describe('lib/stripe', () => {
  const env = { ...process.env };

  afterEach(() => {
    process.env = { ...env };
    resetStripeClientForTests();
  });

  describe('isPlanId', () => {
    it('accepts the two sellable plans', () => {
      expect(isPlanId('chess')).toBe(true);
      expect(isPlanId('growth')).toBe(true);
    });

    it.each([undefined, null, '', 'CHESS', 'enterprise', 42, {}, ['chess']])('rejects %p', value => {
      expect(isPlanId(value)).toBe(false);
    });
  });

  describe('getPriceId', () => {
    it('reads the price ID for each plan from the environment', () => {
      process.env.STRIPE_PRICE_CHESS = 'price_chess123';
      process.env.STRIPE_PRICE_GROWTH = 'price_growth456';
      expect(getPriceId('chess')).toBe('price_chess123');
      expect(getPriceId('growth')).toBe('price_growth456');
    });

    it('returns undefined when the variable is missing', () => {
      delete process.env.STRIPE_PRICE_CHESS;
      expect(getPriceId('chess')).toBeUndefined();
    });

    it('rejects values that are not Stripe price IDs (e.g. a product ID)', () => {
      process.env.STRIPE_PRICE_CHESS = 'prod_abc';
      expect(getPriceId('chess')).toBeUndefined();
    });
  });

  describe('getStripe', () => {
    it('throws when STRIPE_SECRET_KEY is not set', () => {
      delete process.env.STRIPE_SECRET_KEY;
      expect(() => getStripe()).toThrow('STRIPE_SECRET_KEY is not set');
    });

    it('returns the same client on repeated calls', () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_dummy';
      expect(getStripe()).toBe(getStripe());
    });
  });

  describe('getSiteUrl', () => {
    it('uses NEXT_PUBLIC_SITE_URL without a trailing slash', () => {
      process.env.NEXT_PUBLIC_SITE_URL = 'https://www.getanchorstudio.com/';
      expect(getSiteUrl()).toBe('https://www.getanchorstudio.com');
    });

    it('falls back to localhost for local development', () => {
      delete process.env.NEXT_PUBLIC_SITE_URL;
      expect(getSiteUrl()).toBe('http://localhost:3000');
    });
  });
});
