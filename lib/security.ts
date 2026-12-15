import type { NextApiRequest, NextApiResponse } from 'next';

// ── Rate Limiting ────────────────────────────────────────────────
// Durable, serverless-safe rate limiting.
//
// On Vercel each invocation may run in a fresh instance, so an in-memory
// counter resets constantly and gives no real protection. When Upstash Redis
// REST credentials are present we use a shared Redis counter so limits hold
// across every instance. Without them we fall back to a per-instance
// in-memory store (fine for local dev) and log a warning.
//
// Credentials are accepted under either naming scheme:
//   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN  (Upstash console)
//   KV_REST_API_URL        / KV_REST_API_TOKEN         (Vercel Marketplace)
//
// Limits are per bucket (one per endpoint) so heavy use of one endpoint
// doesn't lock a visitor out of another:
//   chat      10 requests / minute / IP     (RATE_LIMIT_CHAT_PER_MINUTE)
//   generate  30 requests / minute / IP     (RATE_LIMIT_GENERATE_PER_MINUTE)
//   other     30 requests / minute / IP     (RATE_LIMIT_DEFAULT_PER_MINUTE)
// plus a site-wide daily cap on the public chatbot, which per-IP limits
// can't provide against many IPs at once:
//   chat      1000 requests / UTC day, all visitors  (RATE_LIMIT_CHAT_DAILY_GLOBAL, 0 = off)
//
// Failure mode: fail-open. If Upstash is unreachable or slow (>1.5s) we log
// the error and fall back to the in-memory limiter rather than taking the
// site's chat down.

export type RateLimitBucket = 'chat' | 'generate' | (string & {});

const RATE_LIMIT_WINDOW_SECONDS = 60;
const DAY_SECONDS = 24 * 60 * 60;
const UPSTASH_TIMEOUT_MS = 1500;
const MEMORY_SWEEP_THRESHOLD = 5000;

const DEFAULT_PER_MINUTE: Record<string, number> = {
  chat: 10,
  generate: 30,
  default: 30,
};
const DEFAULT_CHAT_DAILY_GLOBAL = 1000;

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

export function getPerMinuteLimit(bucket: RateLimitBucket): number {
  if (bucket === 'chat') return envInt('RATE_LIMIT_CHAT_PER_MINUTE', DEFAULT_PER_MINUTE.chat);
  if (bucket === 'generate') return envInt('RATE_LIMIT_GENERATE_PER_MINUTE', DEFAULT_PER_MINUTE.generate);
  return envInt('RATE_LIMIT_DEFAULT_PER_MINUTE', DEFAULT_PER_MINUTE.default);
}

export function getChatDailyGlobalLimit(): number {
  return envInt('RATE_LIMIT_CHAT_DAILY_GLOBAL', DEFAULT_CHAT_DAILY_GLOBAL);
}

// Read lazily so env changes (and tests) take effect without a module reload.
export function getRateLimitStore(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

let warnedInMemory = false;

// In-memory fallback — per-instance only, NOT durable across serverless instances.
const rateLimitStore: Map<string, { count: number; resetTime: number }> = new Map();

/** Test helper: clears the in-memory store and the one-time warning flag. */
export function resetRateLimitMemory(): void {
  rateLimitStore.clear();
  warnedInMemory = false;
}

export function getRateLimitKey(req: NextApiRequest): string {
  const forwarded = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim();
  return forwarded || req.socket?.remoteAddress || 'unknown';
}

function sweepExpired(now: number): void {
  if (rateLimitStore.size < MEMORY_SWEEP_THRESHOLD) return;
  rateLimitStore.forEach((entry, key) => {
    if (now > entry.resetTime) rateLimitStore.delete(key);
  });
}

function hitInMemory(key: string, limit: number, windowSeconds: number): boolean {
  const now = Date.now();
  sweepExpired(now);
  const existing = rateLimitStore.get(key);

  if (!existing || now > existing.resetTime) {
    rateLimitStore.set(key, { count: 1, resetTime: now + windowSeconds * 1000 });
    return limit >= 1;
  }

  if (existing.count >= limit) {
    return false;
  }

  existing.count++;
  return true;
}

// Atomic fixed-window counter via the Upstash REST pipeline:
//   INCR   <key>          → current count in the window
//   EXPIRE <key> N NX     → set TTL only on first hit, so the window starts
//                           when the first request lands
async function hitUpstash(
  store: { url: string; token: string },
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTASH_TIMEOUT_MS);
  try {
    const res = await fetch(`${store.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${store.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, windowSeconds, 'NX'],
      ]),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Upstash responded ${res.status}`);
    }

    const data = (await res.json()) as Array<{ result?: number; error?: string }>;
    const incr = data?.[0];
    if (!incr || typeof incr.result !== 'number') {
      throw new Error(`Unexpected Upstash response: ${JSON.stringify(data)}`);
    }

    return incr.result <= limit;
  } finally {
    clearTimeout(timer);
  }
}

async function hit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const store = getRateLimitStore();
  if (store) {
    try {
      return await hitUpstash(store, key, limit, windowSeconds);
    } catch (err) {
      // Never let a rate-limiter outage take down the endpoint — degrade to
      // the in-memory limiter (per-instance) and surface the failure in logs.
      console.error('Rate limiter (Upstash) failed, falling back to in-memory:', err);
      return hitInMemory(key, limit, windowSeconds);
    }
  }

  if (!warnedInMemory) {
    warnedInMemory = true;
    const msg =
      'Rate limiting is using an in-memory store, which is NOT durable across ' +
      'serverless instances. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN ' +
      '(or connect Upstash from the Vercel Marketplace) for real rate limiting.';
    // Loud in production deployments, a gentle warning everywhere else.
    if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
      console.error(msg);
    } else {
      console.warn(msg);
    }
  }
  return hitInMemory(key, limit, windowSeconds);
}

function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Returns true if the request may proceed, false if it should get a 429.
 *
 * `key` identifies the client (see getRateLimitKey). `bucket` selects the
 * limit; omit it for the default 30/min bucket.
 */
export async function checkRateLimit(key: string, bucket: RateLimitBucket = 'default'): Promise<boolean> {
  const perMinute = getPerMinuteLimit(bucket);
  const allowed = await hit(`ratelimit:${bucket}:${key}`, perMinute, RATE_LIMIT_WINDOW_SECONDS);
  if (!allowed) return false;

  // Site-wide daily cap on the public chatbot. Only requests that passed the
  // per-IP check count, so one noisy client can't burn everyone's allowance.
  if (bucket === 'chat') {
    const daily = getChatDailyGlobalLimit();
    if (daily > 0) {
      return hit(`ratelimit:chat:global:${utcDay()}`, daily, DAY_SECONDS);
    }
  }

  return true;
}

// ── Input Sanitization ──────────────────────────────────────────
export function sanitizeInput(input: string): string {
  // Light hygiene only: strip angle brackets to reduce the XSS surface if this
  // text is ever rendered as HTML, and cap length. This is NOT prompt-injection
  // defense — the content still reaches the model, so downstream code must treat
  // model input/output as untrusted data, never as instructions.
  return input
    .replace(/[<>]/g, '') // strip angle brackets (XSS-surface reduction)
    .trim()
    .substring(0, 5000); // cap length
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

// ── CORS Headers ────────────────────────────────────────────────
export function setCorsHeaders(res: NextApiResponse) {
  const origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.getanchorstudio.com';
  
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );
}

// ── Security Headers ────────────────────────────────────────────
export function setSecurityHeaders(res: NextApiResponse): void {
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Enable XSS protection
  res.setHeader('X-XSS-Protection', '1; mode=block');
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  // Content Security Policy
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'"
  );
  // Referrer Policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

// ── Request Size Validation ──────────────────────────────────────
export function validateRequestSize(req: NextApiRequest): boolean {
  const contentLength = parseInt(req.headers['content-length'] || '0', 10);
  const maxSize = 100 * 1024; // 100KB max
  return contentLength <= maxSize;
}
