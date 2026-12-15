/**
 * End-to-end over-limit checks: the real rate limiter (in-memory mode, no
 * Upstash) wired into the real API route handlers. Only the Claude calls are
 * mocked, so these tests prove a flood of requests gets 429s before it can
 * reach the Anthropic bill.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { createMocks } from 'node-mocks-http';
import chatHandler from '@/pages/api/chat';
import { resetRateLimitMemory } from '@/lib/security';
import { chat } from '@/lib/anthropic';

jest.mock('@/lib/anthropic', () => ({
  chat: jest.fn(async () => 'Test response'),
}));

jest.mock('@/lib/chess-hub', () => ({
  generateNewsletter: jest.fn(async () => 'Generated newsletter'),
  annotateGame: jest.fn(async () => 'Annotation'),
  generateTournamentRecap: jest.fn(async () => 'Recap'),
  generateSocialPost: jest.fn(async () => 'Post'),
  generateLesson: jest.fn(async () => 'Lesson'),
}));

// generate.ts reads GENERATE_API_KEY when it is first loaded, so set it before
// requiring the handler (imports above are hoisted; this require is not).
process.env.GENERATE_API_KEY = 'hub-key';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const generateHandler: (req: NextApiRequest, res: NextApiResponse) => Promise<void> =
  require('@/pages/api/generate').default;

const ENV_KEYS = [
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'KV_REST_API_URL',
  'KV_REST_API_TOKEN',
  'RATE_LIMIT_CHAT_PER_MINUTE',
  'RATE_LIMIT_GENERATE_PER_MINUTE',
  'RATE_LIMIT_CHAT_DAILY_GLOBAL',
  'ANTHROPIC_API_KEY',
];
const savedEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of ENV_KEYS) {
    savedEnv[k] = process.env[k];
    delete process.env[k];
  }
  process.env.ANTHROPIC_API_KEY = 'test-key';
  resetRateLimitMemory();
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
  jest.restoreAllMocks();
});

async function postChat(ip: string) {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: 'POST',
    body: { messages: [{ role: 'user', content: 'hello' }] },
    headers: { 'content-length': '10', 'x-forwarded-for': ip },
  });
  await chatHandler(req, res);
  return res;
}

describe('/api/chat over the limit', () => {
  it('serves 10 messages a minute from one visitor, then returns 429 with Retry-After', async () => {
    for (let i = 0; i < 10; i++) {
      expect((await postChat('203.0.113.10'))._getStatusCode()).toBe(200);
    }
    const blocked = await postChat('203.0.113.10');
    expect(blocked._getStatusCode()).toBe(429);
    expect(blocked._getHeaders()['retry-after']).toBe('60');
    expect(JSON.parse(blocked._getData()).error).toMatch(/too many requests/i);
    expect(chat).toHaveBeenCalledTimes(10); // the 11th never reached Claude
  });

  it('does not block a different visitor', async () => {
    for (let i = 0; i < 11; i++) await postChat('203.0.113.11');
    expect((await postChat('203.0.113.12'))._getStatusCode()).toBe(200);
  });

  it('stops all chat for the day once the site-wide cap is reached', async () => {
    process.env.RATE_LIMIT_CHAT_DAILY_GLOBAL = '5';
    for (let i = 0; i < 5; i++) {
      expect((await postChat(`198.51.100.${i}`))._getStatusCode()).toBe(200);
    }
    expect((await postChat('198.51.100.99'))._getStatusCode()).toBe(429);
    expect(chat).toHaveBeenCalledTimes(5);
  });
});

describe('/api/generate over the limit', () => {
  async function postGenerate(ip: string, key: string) {
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: 'POST',
      body: { type: 'newsletter', club: 'Test Club', data: {} },
      headers: { 'content-length': '10', 'x-forwarded-for': ip, authorization: `Bearer ${key}` },
    });
    await generateHandler(req, res);
    return res;
  }

  it('returns 429 after 30 authenticated requests a minute from one caller', async () => {
    for (let i = 0; i < 30; i++) {
      expect((await postGenerate('192.0.2.1', 'hub-key'))._getStatusCode()).toBe(200);
    }
    const blocked = await postGenerate('192.0.2.1', 'hub-key');
    expect(blocked._getStatusCode()).toBe(429);
    expect(blocked._getHeaders()['retry-after']).toBe('60');
  });

  it('rate-limits unauthenticated floods too, before checking the key', async () => {
    for (let i = 0; i < 30; i++) {
      expect((await postGenerate('192.0.2.2', 'wrong'))._getStatusCode()).toBe(401);
    }
    expect((await postGenerate('192.0.2.2', 'wrong'))._getStatusCode()).toBe(429);
  });

  it('uses a separate allowance from the chatbot', async () => {
    for (let i = 0; i < 11; i++) await postChat('192.0.2.3');
    expect((await postChat('192.0.2.3'))._getStatusCode()).toBe(429);
    expect((await postGenerate('192.0.2.3', 'hub-key'))._getStatusCode()).toBe(200);
  });
});
