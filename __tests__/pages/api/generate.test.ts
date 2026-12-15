import type { NextApiRequest, NextApiResponse } from 'next';
import { createMocks } from 'node-mocks-http';

// Mock the security module (async checkRateLimit)
jest.mock('@/lib/security', () => ({
  checkRateLimit: jest.fn(async () => true),
  getRateLimitKey: jest.fn(() => '127.0.0.1'),
  sanitizeInput: jest.fn((input: string) => input),
  setSecurityHeaders: jest.fn(),
  setCorsHeaders: jest.fn(),
  validateRequestSize: jest.fn(() => true),
}));

// Mock the chess-hub content generators
jest.mock('@/lib/chess-hub', () => ({
  generateNewsletter: jest.fn(async () => 'newsletter content'),
  annotateGame: jest.fn(async () => ''),
  generateTournamentRecap: jest.fn(async () => ''),
  generateSocialPost: jest.fn(async () => ''),
  generateLesson: jest.fn(async () => ''),
  generatePlayerSpotlight: jest.fn(async () => 'spotlight content'),
}));

// GENERATE_API_KEY is captured at module load, so each test sets env then
// re-imports the handler via jest.resetModules().
function loadHandler() {
  let handler!: (req: NextApiRequest, res: NextApiResponse) => Promise<void>;
  jest.isolateModules(() => {
    handler = require('@/pages/api/generate').default;
  });
  return handler;
}

const validBody = { type: 'newsletter', club: 'Test Club', data: {} };

describe('/api/generate auth', () => {
  const ORIGINAL = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...ORIGINAL, ANTHROPIC_API_KEY: 'test-anthropic-key' };
  });

  afterAll(() => {
    process.env = ORIGINAL;
  });

  it('fails closed with 500 when GENERATE_API_KEY is not set', async () => {
    delete process.env.GENERATE_API_KEY;
    const handler = loadHandler();

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: 'POST',
      body: validBody,
      headers: { 'content-length': '20', authorization: 'Bearer anything' },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(500);
    expect(JSON.parse(res._getData()).error).toBe('Server configuration error');
  });

  it('rejects with 401 when the provided key is wrong', async () => {
    process.env.GENERATE_API_KEY = 'correct-key';
    const handler = loadHandler();

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: 'POST',
      body: validBody,
      headers: { 'content-length': '20', authorization: 'Bearer wrong-key' },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(401);
    expect(JSON.parse(res._getData()).error).toBe('Unauthorized');
  });

  it('rejects with 401 when no Authorization header is provided', async () => {
    process.env.GENERATE_API_KEY = 'correct-key';
    const handler = loadHandler();

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: 'POST',
      body: validBody,
      headers: { 'content-length': '20' },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(401);
  });

  it('accepts a request with the correct key', async () => {
    process.env.GENERATE_API_KEY = 'correct-key';
    const handler = loadHandler();

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: 'POST',
      body: validBody,
      headers: { 'content-length': '20', authorization: 'Bearer correct-key' },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    const data = JSON.parse(res._getData());
    expect(data.content).toBe('newsletter content');
    expect(data.type).toBe('newsletter');
  });
});

describe('/api/generate player-spotlight', () => {
  const ORIGINAL = process.env;
  const AUTH = { 'content-length': '20', authorization: 'Bearer correct-key' };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...ORIGINAL, ANTHROPIC_API_KEY: 'test-anthropic-key', GENERATE_API_KEY: 'correct-key' };
  });

  afterAll(() => {
    process.env = ORIGINAL;
  });

  async function call(body: Record<string, unknown>) {
    const handler = loadHandler();
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method: 'POST', body, headers: AUTH });
    await handler(req, res);
    return { status: res._getStatusCode(), data: JSON.parse(res._getData()) };
  }

  it('returns 200 with the generated spotlight', async () => {
    const { status, data } = await call({
      type: 'player-spotlight',
      club: 'Edison Chess Club',
      data: { player: 'Aiden Torres', rating: 721, previousRating: 621 },
    });
    expect(status).toBe(200);
    expect(data).toEqual({ content: 'spotlight content', type: 'player-spotlight' });
  });

  it('passes clean, typed data to the generator', async () => {
    const generatePlayerSpotlight = jest.requireMock('@/lib/chess-hub').generatePlayerSpotlight as jest.Mock;
    await call({
      type: 'player-spotlight',
      club: 'Edison Chess Club',
      data: {
        player: '  Aiden Torres  ',
        title: 'Club champion',
        rating: 721,
        achievements: ['First rated win', '', 42, 'Club championship'],
        recentGames: [
          { id: '1', white: 'Aiden Torres', black: 'Bo', result: '1-0', pgn: '', date: '2026-12-01' },
          { id: '2', white: 'Aiden Torres', black: 'Cy', result: 'won', pgn: '', date: '2026-12-02' },
          null,
        ],
        quote: 'Now I just want to see what I missed.',
      },
    });
    expect(generatePlayerSpotlight).toHaveBeenCalledTimes(1);
    const [club, spotlight] = generatePlayerSpotlight.mock.calls[0];
    expect(club).toBe('Edison Chess Club');
    expect(spotlight.player).toBe('Aiden Torres');
    expect(spotlight.title).toBe('Club champion');
    expect(spotlight.rating).toBe(721);
    // Empty and non-string achievements are dropped.
    expect(spotlight.achievements).toEqual(['First rated win', 'Club championship']);
    // Games with an invalid result, or that are not objects, are dropped.
    expect(spotlight.recentGames).toHaveLength(1);
    expect(spotlight.recentGames[0].black).toBe('Bo');
    expect(spotlight.quote).toBe('Now I just want to see what I missed.');
    expect(spotlight.bio).toBeUndefined();
  });

  it('sanitizes the player name and free-text fields', async () => {
    const sanitizeInput = jest.requireMock('@/lib/security').sanitizeInput as jest.Mock;
    await call({
      type: 'player-spotlight',
      club: 'Club',
      data: { player: 'Aiden', bio: 'Third grader', quote: 'Hi' },
    });
    const sanitized = sanitizeInput.mock.calls.map(c => c[0]);
    expect(sanitized).toEqual(expect.arrayContaining(['Club', 'Aiden', 'Third grader', 'Hi']));
  });

  it('returns 400 when data.player is missing', async () => {
    const { status, data } = await call({ type: 'player-spotlight', club: 'Club', data: {} });
    expect(status).toBe(400);
    expect(data.error).toBe('Missing data.player for player-spotlight');
  });

  it('returns 400 when data itself is missing', async () => {
    const { status } = await call({ type: 'player-spotlight', club: 'Club' });
    expect(status).toBe(400);
  });

  it('returns 400 when data.player is blank', async () => {
    const { status } = await call({ type: 'player-spotlight', club: 'Club', data: { player: '   ' } });
    expect(status).toBe(400);
  });

  it.each([
    ['rating', 'high'],
    ['previousRating', null],
    ['peakRating', Number.NaN],
  ])('returns 400 when data.%s is not a number', async (field, value) => {
    const { status, data } = await call({
      type: 'player-spotlight', club: 'Club', data: { player: 'A', [field]: value },
    });
    expect(status).toBe(400);
    expect(data.error).toBe(`data.${field} must be a number`);
  });

  it('returns 400 when achievements or recentGames are not arrays', async () => {
    expect((await call({ type: 'player-spotlight', club: 'Club', data: { player: 'A', achievements: 'won' } })).status).toBe(400);
    expect((await call({ type: 'player-spotlight', club: 'Club', data: { player: 'A', recentGames: {} } })).status).toBe(400);
  });

  it('does not call Claude when validation fails', async () => {
    const generatePlayerSpotlight = jest.requireMock('@/lib/chess-hub').generatePlayerSpotlight as jest.Mock;
    await call({ type: 'player-spotlight', club: 'Club', data: {} });
    expect(generatePlayerSpotlight).not.toHaveBeenCalled();
  });

  it('returns 500 when generation fails', async () => {
    const generatePlayerSpotlight = jest.requireMock('@/lib/chess-hub').generatePlayerSpotlight as jest.Mock;
    generatePlayerSpotlight.mockRejectedValueOnce(new Error('Claude overloaded'));
    const { status, data } = await call({ type: 'player-spotlight', club: 'Club', data: { player: 'A' } });
    expect(status).toBe(500);
    expect(data.type).toBe('player-spotlight');
  });

  it('still requires the API key', async () => {
    const handler = loadHandler();
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: 'POST',
      body: { type: 'player-spotlight', club: 'Club', data: { player: 'A' } },
      headers: { 'content-length': '20' },
    });
    await handler(req, res);
    expect(res._getStatusCode()).toBe(401);
  });

  it('still rejects unknown content types with 400', async () => {
    const { status, data } = await call({ type: 'mystery', club: 'Club', data: {} });
    expect(status).toBe(400);
    expect(data.error).toBe('Unknown content type: mystery');
  });
});
