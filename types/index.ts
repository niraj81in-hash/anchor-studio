// ── Chat types ───────────────────────────────────────────────────────
export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  messages: Message[];
}

export interface ChatResponse {
  reply: string;
  error?: string;
}

// ── Content generation types (chess-club-hub integration) ────────────
export type ContentType =
  | 'newsletter'
  | 'tournament-recap'
  | 'game-annotation'
  | 'player-spotlight'
  | 'social-post'
  | 'lesson';

export interface GenerateRequest {
  type: ContentType;
  club: string;
  data: Record<string, unknown>;
}

export interface GenerateResponse {
  content: string;
  type: ContentType;
  error?: string;
}

// ── Player spotlight input (type: 'player-spotlight') ────────────────
// Only `player` is required. Everything else is optional and, when given,
// is the ONLY source of facts the model may use — it is told never to invent
// ratings, results, achievements or quotes about a real person.
export interface PlayerSpotlightData {
  /** Player's name as it should appear in print. */
  player: string;
  /** Chess title or honorific, e.g. "NM", "Life Master", "Club champion". */
  title?: string;
  /** Current rating. */
  rating?: number;
  /** Rating at the start of the period, used to describe progress. */
  previousRating?: number;
  /** Peak rating, if notable. */
  peakRating?: number;
  /** Short factual achievements, e.g. "Won the U1200 section at the Spring Open". */
  achievements?: string[];
  /** Recent games involving the player; used for a W/D/L record and highlights. */
  recentGames?: ChessGame[];
  /** Short background supplied by the club (school, grade, years playing...). */
  bio?: string;
  /** A real quote from the player. Used verbatim; never invented. */
  quote?: string;
}

// ── chess-club-hub game types (mirrors db.js structure) ─────────────
export interface ChessGame {
  id: string;
  white: string;
  black: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  pgn: string;
  date: string;
  event?: string;
}

export interface ClubStats {
  clubName: string;
  totalGames: number;
  players: string[];
  recentResults: ChessGame[];
}

// ── Service / pricing types ──────────────────────────────────────────
export interface Service {
  name: string;
  description: string;
  icon: string;
}

export interface PricingPlan {
  name: string;
  price?: string;
  features: string[];
  popular?: boolean;
  chessHub?: boolean;
}

export interface PortfolioSampleSection {
  heading?: string;
  body: string;
  /** Optional diagram/illustration shown after the body (path under /public). */
  image?: string;
  /** Caption rendered beneath the image. */
  caption?: string;
}

export interface PortfolioSample {
  title: string;
  type: string;
  excerpt: string;
  content: string;
  slug: string;
  sections: PortfolioSampleSection[];
  /** Surfaces the sample first and shows a credibility badge. */
  featured?: boolean;
  /** Short "as featured in" label, e.g. "Featured in US Chess". */
  sourceLabel?: string;
  /** External link backing the sourceLabel (e.g. the published article). */
  sourceUrl?: string;
}

export interface Testimonial {
  quote: string;
  author: string;
  role: string;
}

export interface PositioningFeature {
  icon: string;
  title: string;
  description: string;
}

export interface Positioning {
  paragraph: string;
  features: PositioningFeature[];
}
