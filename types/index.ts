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
  /** Monthly price in whole US dollars; quarterly is derived (lib/pricing.ts). */
  monthlyPrice?: number;
  /** Stripe plan key; when set, the plan card shows a Subscribe button. */
  planId?: 'chess' | 'growth';
  features: string[];
  popular?: boolean;
  chessHub?: boolean;
}

/** A one-time service sold on the site (Stripe Checkout, payment mode). */
export interface OneTimeService {
  id: 'single-post' | 'tournament-recap' | 'player-spotlight' | 'game-annotation';
  name: string;
  description: string;
  /**
   * Price per item in whole US dollars. This is also what Stripe charges:
   * the server builds the Checkout line item from it, never from the browser.
   * Leave undefined to show "Ask for a price" instead of a Buy button.
   */
  price?: number;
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
