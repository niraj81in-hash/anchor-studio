import type { NextApiRequest, NextApiResponse } from 'next';
import { timingSafeEqual } from 'crypto';
import {
  generateNewsletter,
  annotateGame,
  generateTournamentRecap,
  generateSocialPost,
  generateLesson,
  generatePlayerSpotlight,
} from '@/lib/chess-hub';
import type { ChessGame, GenerateRequest, GenerateResponse, PlayerSpotlightData } from '@/types';
import {
  checkRateLimit,
  getRateLimitKey,
  sanitizeInput,
  setSecurityHeaders,
  setCorsHeaders,
  validateRequestSize,
} from '@/lib/security';

// API key for chess-club-hub integration (stored as env var)
const GENERATE_API_KEY = process.env.GENERATE_API_KEY;

// Constant-time comparison to avoid leaking the key via timing.
function keysMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

// Validate and sanitize the `data` payload for a player spotlight.
// Returns the clean data, or an error message for a 400 response.
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const optionalText = (v: unknown, max: number) =>
  typeof v === 'string' && v.trim() ? sanitizeInput(v.trim()).substring(0, max) : undefined;

function parsePlayerSpotlight(
  data: Record<string, unknown> | undefined,
): { ok: true; value: PlayerSpotlightData } | { ok: false; error: string } {
  const d = data ?? {};
  const player = optionalText(d.player, 100);
  if (!player) return { ok: false, error: 'Missing data.player for player-spotlight' };

  for (const field of ['rating', 'previousRating', 'peakRating'] as const) {
    if (d[field] !== undefined && !isFiniteNumber(d[field])) {
      return { ok: false, error: `data.${field} must be a number` };
    }
  }
  if (d.achievements !== undefined && !Array.isArray(d.achievements)) {
    return { ok: false, error: 'data.achievements must be an array of strings' };
  }
  if (d.recentGames !== undefined && !Array.isArray(d.recentGames)) {
    return { ok: false, error: 'data.recentGames must be an array of games' };
  }

  const achievements = ((d.achievements as unknown[]) ?? [])
    .map(a => optionalText(a, 200))
    .filter((a): a is string => Boolean(a));

  const recentGames = ((d.recentGames as unknown[]) ?? [])
    .filter((g): g is ChessGame => {
      const game = g as Partial<ChessGame> | null;
      return Boolean(
        game &&
        typeof game.white === 'string' &&
        typeof game.black === 'string' &&
        (game.result === '1-0' || game.result === '0-1' || game.result === '1/2-1/2'),
      );
    })
    .map(g => ({
      ...g,
      white: sanitizeInput(g.white),
      black: sanitizeInput(g.black),
      event: g.event ? sanitizeInput(g.event) : undefined,
    }));

  return {
    ok: true,
    value: {
      player,
      title: optionalText(d.title, 50),
      rating: d.rating as number | undefined,
      previousRating: d.previousRating as number | undefined,
      peakRating: d.peakRating as number | undefined,
      achievements,
      recentGames,
      bio: optionalText(d.bio, 1000),
      quote: optionalText(d.quote, 500),
    },
  };
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<GenerateResponse>,
) {
  // Set security headers
  setSecurityHeaders(res);
  setCorsHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ content: '', type: 'newsletter', error: 'Method not allowed' });
  }

  // Check request size
  if (!validateRequestSize(req)) {
    return res.status(413).json({ content: '', type: 'newsletter', error: 'Request payload too large' });
  }

  // Rate limiting
  const clientKey = getRateLimitKey(req);
  if (!(await checkRateLimit(clientKey))) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({ content: '', type: 'newsletter', error: 'Too many requests. Please try again later.' });
  }

  // Authenticate with API key — fail closed. A missing GENERATE_API_KEY is a
  // server misconfiguration, not an invitation to serve unauthenticated (and
  // billable) content generation to the public.
  if (!GENERATE_API_KEY) {
    console.error('GENERATE_API_KEY is not set — rejecting all /api/generate requests');
    return res.status(500).json({ content: '', type: 'newsletter', error: 'Server configuration error' });
  }
  const authHeader = req.headers['authorization'];
  const providedKey = authHeader?.replace('Bearer ', '') ?? '';
  if (!keysMatch(providedKey, GENERATE_API_KEY)) {
    return res.status(401).json({ content: '', type: 'newsletter', error: 'Unauthorized' });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ content: '', type: 'newsletter', error: 'Server configuration error' });
  }

  const { type, club, data } = req.body as GenerateRequest;

  if (!type || !club) {
    return res.status(400).json({ content: '', type: 'newsletter', error: 'Missing type or club' });
  }

  // Sanitize inputs
  const sanitizedClub = sanitizeInput(club);

  try {
    let content = '';

    switch (type) {
      case 'newsletter':
        content = await generateNewsletter({
          clubName: sanitizedClub,
          totalGames: (data.totalGames as number) ?? 0,
          players: (data.players as string[])?.map(p => sanitizeInput(p)) ?? [],
          recentResults: (data.recentResults as Parameters<typeof generateNewsletter>[0]['recentResults']) ?? [],
        });
        break;

      case 'game-annotation':
        content = await annotateGame(data.game as Parameters<typeof annotateGame>[0]);
        break;

      case 'tournament-recap':
        content = await generateTournamentRecap(
          sanitizedClub,
          (data.games as Parameters<typeof generateTournamentRecap>[1]) ?? [],
          sanitizeInput((data.winner as string) ?? ''),
        );
        break;

      case 'social-post':
        content = await generateSocialPost(
          sanitizedClub,
          data.game as Parameters<typeof generateSocialPost>[1],
        );
        break;

      case 'lesson':
        content = await generateLesson(
          data.position as string,
          data.evalScore as number,
          data.bestMove as string,
        );
        break;

      case 'player-spotlight': {
        const parsed = parsePlayerSpotlight(data);
        if (!parsed.ok) {
          return res.status(400).json({ content: '', type, error: parsed.error });
        }
        content = await generatePlayerSpotlight(sanitizedClub, parsed.value);
        break;
      }

      default: {
        // Compile-time guard: adding a ContentType without a case here is a type error.
        const unhandled: never = type;
        return res.status(400).json({ content: '', type, error: `Unknown content type: ${unhandled}` });
      }
    }

    return res.status(200).json({ content, type });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Content generation error:', message);
    return res.status(500).json({ content: '', type, error: message });
  }
}
