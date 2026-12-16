import type { NextApiRequest } from 'next';
import {
  checkRateLimit,
  getRateLimitKey,
  getRateLimitStore,
  getPerMinuteLimit,
  getChatDailyGlobalLimit,
  resetRateLimitMemory,
} from '@/lib/security';

const ENV_KEYS = [
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'KV_REST_API_URL',
  'KV_REST_API_TOKEN',
  'RATE_LIMIT_CHAT_PER_MINUTE',
  'RATE_LIMIT_GENERATE_PER_MINUTE',
  'RATE_LIMIT_DEFAULT_PER_MINUTE',
  'RATE_LIMIT_CHAT_DAILY_GLOBAL',
  'VERCEL_ENV',
];

const savedEnv: Record<string, string | undefined> = {};
const originalFetch = (global as { fetch?: unknown }).fetch;

beforeEach(() => {
  for (const k of ENV_KEYS) {
    savedEnv[k] = process.env[k];
    delete process.env[k];
  }
  resetRateLimitMemory();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
  (global as { fetch?: unknown }).fetch = originalFetch;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function hitN(key: string, bucket: string, n: number): Promise<boolean[]> {
  const out: boolean[] = [];
  for (let i = 0; i < n; i++) out.push(await checkRateLimit(key, bucket));
  return out;
}

function upstashResponse(count: number) {
  return {
    ok: true,
    status: 200,
    json: async () => [{ result: count }, { result: 1 }],
  };
}

describe('rate limit configuration', () => {
  it('uses the documented defaults', () => {
    expect(getPerMinuteLimit('chat')).toBe(10);
    expect(getPerMinuteLimit('generate')).toBe(30);
    expect(getPerMinuteLimit('anything-else')).toBe(30);
    expect(getChatDailyGlobalLimit()).toBe(1000);
  });

  it('reads overrides from env vars and ignores junk values', () => {
    process.env.RATE_LIMIT_CHAT_PER_MINUTE = '5';
    process.env.RATE_LIMIT_GENERATE_PER_MINUTE = '100';
    process.env.RATE_LIMIT_CHAT_DAILY_GLOBAL = 'not-a-number';
    expect(getPerMinuteLimit('chat')).toBe(5);
    expect(getPerMinuteLimit('generate')).toBe(100);
    expect(getChatDailyGlobalLimit()).toBe(1000);
  });

  it('finds Upstash credentials under the Upstash names', () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://a.upstash.io/';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'tok-a';
    expect(getRateLimitStore()).toEqual({ url: 'https://a.upstash.io', token: 'tok-a' });
  });

  it('finds Upstash credentials under the Vercel Marketplace (KV_*) names', () => {
    process.env.KV_REST_API_URL = 'https://b.upstash.io';
    process.env.KV_REST_API_TOKEN = 'tok-b';
    expect(getRateLimitStore()).toEqual({ url: 'https://b.upstash.io', token: 'tok-b' });
  });

  it('reports no store when only half the credentials are set', () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://a.upstash.io';
    expect(getRateLimitStore()).toBeNull();
  });
});

describe('getRateLimitKey', () => {
  it('uses the first x-forwarded-for address, trimmed', () => {
    const req = { headers: { 'x-forwarded-for': ' 203.0.113.7 , 10.0.0.1' }, socket: {} } as unknown as NextApiRequest;
    expect(getRateLimitKey(req)).toBe('203.0.113.7');
  });

  it('falls back to the socket address, then "unknown"', () => {
    const withSocket = { headers: {}, socket: { remoteAddress: '198.51.100.2' } } as unknown as NextApiRequest;
    const bare = { headers: {}, socket: {} } as unknown as NextApiRequest;
    expect(getRateLimitKey(withSocket)).toBe('198.51.100.2');
    expect(getRateLimitKey(bare)).toBe('unknown');
  });
});

describe('in-memory limiter (no Upstash configured)', () => {
  it('allows 10 chat requests per minute and blocks the 11th', async () => {
    const results = await hitN('1.1.1.1', 'chat', 11);
    expect(results.slice(0, 10)).toEqual(Array(10).fill(true));
    expect(results[10]).toBe(false);
  });

  it('allows 30 generate requests per minute and blocks the 31st', async () => {
    const results = await hitN('1.1.1.1', 'generate', 31);
    expect(results.filter(Boolean)).toHaveLength(30);
    expect(results[30]).toBe(false);
  });

  it('keeps each endpoint in its own bucket', async () => {
    await hitN('2.2.2.2', 'chat', 11);
    expect(await checkRateLimit('2.2.2.2', 'chat')).toBe(false);
    expect(await checkRateLimit('2.2.2.2', 'generate')).toBe(true);
  });

  it('keeps each client separate', async () => {
    await hitN('3.3.3.3', 'chat', 11);
    expect(await checkRateLimit('3.3.3.3', 'chat')).toBe(false);
    expect(await checkRateLimit('4.4.4.4', 'chat')).toBe(true);
  });

  it('opens again after the one-minute window', async () => {
    jest.useFakeTimers();
    await hitN('5.5.5.5', 'chat', 11);
    expect(await checkRateLimit('5.5.5.5', 'chat')).toBe(false);
    jest.advanceTimersByTime(61_000);
    expect(await checkRateLimit('5.5.5.5', 'chat')).toBe(true);
  });

  it('honours a lower limit set by env var', async () => {
    process.env.RATE_LIMIT_CHAT_PER_MINUTE = '2';
    expect(await hitN('6.6.6.6', 'chat', 3)).toEqual([true, true, false]);
  });

  it('blocks everything in a bucket set to 0', async () => {
    process.env.RATE_LIMIT_GENERATE_PER_MINUTE = '0';
    expect(await checkRateLimit('7.7.7.7', 'generate')).toBe(false);
  });

  it('logs a loud error once in production when no store is configured', async () => {
    process.env.VERCEL_ENV = 'production';
    await hitN('8.8.8.8', 'chat', 3);
    const calls = (console.error as jest.Mock).mock.calls.filter(c => String(c[0]).includes('in-memory'));
    expect(calls).toHaveLength(1);
  });
});

describe('site-wide daily chat cap', () => {
  beforeEach(() => {
    process.env.RATE_LIMIT_CHAT_DAILY_GLOBAL = '3';
  });

  it('blocks new visitors once the daily total is reached', async () => {
    expect(await checkRateLimit('10.0.0.1', 'chat')).toBe(true);
    expect(await checkRateLimit('10.0.0.2', 'chat')).toBe(true);
    expect(await checkRateLimit('10.0.0.3', 'chat')).toBe(true);
    expect(await checkRateLimit('10.0.0.4', 'chat')).toBe(false);
  });

  it('does not count requests already blocked per-IP against the daily total', async () => {
    process.env.RATE_LIMIT_CHAT_PER_MINUTE = '1';
    expect(await checkRateLimit('10.0.1.1', 'chat')).toBe(true); // daily: 1
    for (let i = 0; i < 20; i++) {
      expect(await checkRateLimit('10.0.1.1', 'chat')).toBe(false); // per-IP blocked, daily untouched
    }
    expect(await checkRateLimit('10.0.1.2', 'chat')).toBe(true); // daily: 2
    expect(await checkRateLimit('10.0.1.3', 'chat')).toBe(true); // daily: 3
    expect(await checkRateLimit('10.0.1.4', 'chat')).toBe(false);
  });

  it('resets on the next UTC day', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-15T23:59:00Z'));
    await checkRateLimit('10.0.2.1', 'chat');
    await checkRateLimit('10.0.2.2', 'chat');
    await checkRateLimit('10.0.2.3', 'chat');
    expect(await checkRateLimit('10.0.2.4', 'chat')).toBe(false);
    jest.setSystemTime(new Date('2026-12-16T00:01:00Z'));
    expect(await checkRateLimit('10.0.2.5', 'chat')).toBe(true);
  });

  it('can be switched off with 0', async () => {
    process.env.RATE_LIMIT_CHAT_DAILY_GLOBAL = '0';
    const results = [];
    for (let i = 0; i < 10; i++) results.push(await checkRateLimit(`10.0.3.${i}`, 'chat'));
    expect(results.every(Boolean)).toBe(true);
  });

  it('does not apply to the generate endpoint', async () => {
    const results = [];
    for (let i = 0; i < 10; i++) results.push(await checkRateLimit(`10.0.4.${i}`, 'generate'));
    expect(results.every(Boolean)).toBe(true);
  });
});

describe('Upstash limiter', () => {
  beforeEach(() => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://example.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';
  });

  it('sends an atomic INCR + EXPIRE NX pipeline with the token', async () => {
    const fetchMock = jest.fn(async () => upstashResponse(1));
    (global as { fetch?: unknown }).fetch = fetchMock;

    expect(await checkRateLimit('9.9.9.9', 'generate')).toBe(true);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://example.upstash.io/pipeline');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token');
    expect(JSON.parse(init.body as string)).toEqual([
      ['INCR', 'ratelimit:generate:9.9.9.9'],
      ['EXPIRE', 'ratelimit:generate:9.9.9.9', 60, 'NX'],
    ]);
  });

  it('allows the request at the limit and blocks the one over it', async () => {
    (global as { fetch?: unknown }).fetch = jest.fn(async () => upstashResponse(30));
    expect(await checkRateLimit('9.9.9.9', 'generate')).toBe(true);
    (global as { fetch?: unknown }).fetch = jest.fn(async () => upstashResponse(31));
    expect(await checkRateLimit('9.9.9.9', 'generate')).toBe(false);
  });

  it('checks the per-IP bucket, then the daily chat total', async () => {
    const fetchMock = jest.fn(async () => upstashResponse(1));
    (global as { fetch?: unknown }).fetch = fetchMock;
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-15T12:00:00Z'));

    expect(await checkRateLimit('9.9.9.9', 'chat')).toBe(true);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const bodies = fetchMock.mock.calls.map(c => JSON.parse((c as unknown as [string, RequestInit])[1].body as string));
    expect(bodies[0][0]).toEqual(['INCR', 'ratelimit:chat:9.9.9.9']);
    expect(bodies[1]).toEqual([
      ['INCR', 'ratelimit:chat:global:2026-12-15'],
      ['EXPIRE', 'ratelimit:chat:global:2026-12-15', 86400, 'NX'],
    ]);
  });

  it('skips the daily check when the per-IP check already failed', async () => {
    const fetchMock = jest.fn(async () => upstashResponse(11));
    (global as { fetch?: unknown }).fetch = fetchMock;
    expect(await checkRateLimit('9.9.9.9', 'chat')).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('blocks when the daily chat total is over the cap', async () => {
    process.env.RATE_LIMIT_CHAT_DAILY_GLOBAL = '1000';
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(upstashResponse(1)) // per-IP
      .mockResolvedValueOnce(upstashResponse(1001)); // daily total
    (global as { fetch?: unknown }).fetch = fetchMock;
    expect(await checkRateLimit('9.9.9.9', 'chat')).toBe(false);
  });

  it('falls back to in-memory limiting when Upstash errors', async () => {
    (global as { fetch?: unknown }).fetch = jest.fn(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    const results = await hitN('9.9.9.8', 'generate', 31);
    expect(results.filter(Boolean)).toHaveLength(30);
    expect(results[30]).toBe(false);
    expect(console.error).toHaveBeenCalled();
  });

  it('falls back when Upstash returns an unexpected body', async () => {
    (global as { fetch?: unknown }).fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => [{ error: 'WRONGTYPE' }] }));
    expect(await checkRateLimit('9.9.9.7', 'generate')).toBe(true);
    expect(console.error).toHaveBeenCalled();
  });

  it('gives up on a slow Upstash after 1.5 seconds and falls back', async () => {
    jest.useFakeTimers();
    (global as { fetch?: unknown }).fetch = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const pending = checkRateLimit('9.9.9.6', 'generate');
    jest.advanceTimersByTime(1500);
    await expect(pending).resolves.toBe(true);
    expect(console.error).toHaveBeenCalled();
  });

  it('works with the Vercel Marketplace variable names', async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    process.env.KV_REST_API_URL = 'https://kv.upstash.io';
    process.env.KV_REST_API_TOKEN = 'kv-token';
    const fetchMock = jest.fn(async () => upstashResponse(1));
    (global as { fetch?: unknown }).fetch = fetchMock;

    expect(await checkRateLimit('9.9.9.5', 'generate')).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://kv.upstash.io/pipeline');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer kv-token');
  });
});
