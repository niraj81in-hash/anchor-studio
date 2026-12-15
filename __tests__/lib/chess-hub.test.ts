import type { ChessGame } from '@/types';

// Mock the Claude layer so no network call is ever made.
jest.mock('@/lib/anthropic', () => ({
  generateContent: jest.fn(async () => 'spotlight content'),
}));

import { generateContent } from '@/lib/anthropic';
import { computePlayerRecord, generatePlayerSpotlight } from '@/lib/chess-hub';

const mockGenerate = generateContent as jest.MockedFunction<typeof generateContent>;

const game = (white: string, black: string, result: ChessGame['result'], event?: string): ChessGame => ({
  id: `${white}-${black}-${result}`,
  white,
  black,
  result,
  pgn: '1. e4 e5',
  date: '2026-12-01',
  event,
});

describe('computePlayerRecord', () => {
  it('counts wins, draws and losses from both colours', () => {
    const games = [
      game('Aiden', 'Bo', '1-0'),   // win as white
      game('Cy', 'Aiden', '0-1'),   // win as black
      game('Aiden', 'Di', '1/2-1/2'), // draw
      game('Ed', 'Aiden', '1-0'),   // loss as black
      game('Aiden', 'Fi', '0-1'),   // loss as white
    ];
    expect(computePlayerRecord('Aiden', games)).toEqual({ wins: 2, draws: 1, losses: 2, played: 5 });
  });

  it('ignores games the player did not play', () => {
    expect(computePlayerRecord('Aiden', [game('Bo', 'Cy', '1-0')])).toEqual({
      wins: 0, draws: 0, losses: 0, played: 0,
    });
  });

  it('matches names case-insensitively and ignores surrounding spaces', () => {
    expect(computePlayerRecord('aiden torres', [game(' Aiden Torres ', 'Bo', '1-0')]).wins).toBe(1);
  });
});

describe('generatePlayerSpotlight', () => {
  beforeEach(() => mockGenerate.mockClear());

  const lastCall = () => {
    const [prompt, system, maxTokens] = mockGenerate.mock.calls[0];
    return { prompt, system, maxTokens };
  };

  it('returns the generated content', async () => {
    await expect(generatePlayerSpotlight('Edison Chess Club', { player: 'Aiden Torres' }))
      .resolves.toBe('spotlight content');
    expect(mockGenerate).toHaveBeenCalledTimes(1);
  });

  it('works with only the player name', async () => {
    await generatePlayerSpotlight('Edison Chess Club', { player: 'Aiden Torres' });
    const { prompt } = lastCall();
    expect(prompt).toContain('Edison Chess Club');
    expect(prompt).toContain('Name: Aiden Torres');
    expect(prompt).not.toContain('Rating');
    expect(prompt).not.toContain('Quote');
    expect(prompt).not.toContain('Recent record');
  });

  it('includes all provided facts, with the rating change', async () => {
    await generatePlayerSpotlight('Edison Chess Club', {
      player: 'Aiden Torres',
      title: 'Club champion',
      rating: 721,
      previousRating: 621,
      peakRating: 730,
      bio: 'Third grader, started in January.',
      achievements: ['First rated win', 'Club championship'],
      quote: 'Now I just want to see what I missed.',
    });
    const { prompt } = lastCall();
    expect(prompt).toContain('Title: Club champion');
    expect(prompt).toContain('Rating: 721 (was 621, +100)');
    expect(prompt).toContain('Peak rating: 730');
    expect(prompt).toContain('Background: Third grader, started in January.');
    expect(prompt).toContain('• First rated win');
    expect(prompt).toContain('• Club championship');
    expect(prompt).toContain('"Now I just want to see what I missed."');
  });

  it('shows a rating drop with a minus sign', async () => {
    await generatePlayerSpotlight('Club', { player: 'A', rating: 1150, previousRating: 1200 });
    expect(lastCall().prompt).toContain('Rating: 1150 (was 1200, -50)');
  });

  it('shows the rating alone when there is no previous rating', async () => {
    await generatePlayerSpotlight('Club', { player: 'A', rating: 1500 });
    expect(lastCall().prompt).toContain('Rating: 1500\n');
  });

  it('adds the record and only the player\'s own games', async () => {
    await generatePlayerSpotlight('Club', {
      player: 'Aiden',
      recentGames: [
        game('Aiden', 'Bo', '1-0', 'Spring Open'),
        game('Cy', 'Di', '0-1', 'Other board'),
        game('Ed', 'Aiden', '1/2-1/2'),
      ],
    });
    const { prompt } = lastCall();
    expect(prompt).toContain('Recent record: 1 wins, 1 draws, 0 losses in 2 games');
    expect(prompt).toContain('Aiden vs Bo: 1-0 (Spring Open)');
    expect(prompt).toContain('Ed vs Aiden: 1/2-1/2 (Club game)');
    expect(prompt).not.toContain('Cy vs Di');
  });

  it('caps achievements at 10 and listed games at 5', async () => {
    const achievements = Array.from({ length: 15 }, (_, i) => `Achievement ${i + 1}`);
    const recentGames = Array.from({ length: 8 }, (_, i) => game('Aiden', `Opp${i + 1}`, '1-0'));
    await generatePlayerSpotlight('Club', { player: 'Aiden', achievements, recentGames });
    const { prompt } = lastCall();
    expect(prompt).toContain('Achievement 10');
    expect(prompt).not.toContain('Achievement 11');
    expect(prompt).toContain('Opp5');
    expect(prompt).not.toContain('Opp6');
    // The record still counts every game supplied.
    expect(prompt).toContain('in 8 games');
  });

  it('uses the spotlight system prompt, which forbids invented facts and quotes', async () => {
    await generatePlayerSpotlight('Club', { player: 'A' });
    const { system, maxTokens } = lastCall();
    expect(system).toContain('player spotlight');
    expect(system).toContain('use ONLY the facts provided');
    expect(system).toMatch(/if none is provided, do not write one/);
    expect(maxTokens).toBe(400);
  });

  it('passes Claude errors through to the caller', async () => {
    mockGenerate.mockRejectedValueOnce(new Error('overloaded'));
    await expect(generatePlayerSpotlight('Club', { player: 'A' })).rejects.toThrow('overloaded');
  });
});
