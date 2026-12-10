import { Risk } from './types';

/** Every threshold that decides risk and Top Picks lives here, so the rules are visible and adjustable. */
export const RISK_CONFIG = {
  lowProb: 0.7, lowConf: 50, // LOW: probability >= 70% AND data confidence >= 50
  midProb: 0.52, midConf: 30, // MEDIUM: probability >= 52% AND data confidence >= 30
  highMinProb: 0.2, // HIGH picks below 20% are too speculative to list
  minSample: 5, // a team needs at least this many matches before we predict it
  topMinProb: 0.6, topMinConf: 40, // Top Picks floor
};

const VOLATILE = new Set(['Correct score', 'First goal', 'Half-time score']);

/** Risk is not probability alone: low data confidence or a volatile market pushes a pick up a tier. */
export function classify(market: string, prob: number, confidence: number): Risk {
  const C = RISK_CONFIG;
  if (VOLATILE.has(market)) return 'HIGH';
  if (prob >= C.lowProb && confidence >= C.lowConf) return 'LOW';
  if (prob >= C.midProb && confidence >= C.midConf) return 'MEDIUM';
  return 'HIGH';
}

/** How much each market is trusted in rankings (1 = most reliable). */
export function marketWeight(market: string) {
  if (market === 'Double chance' || market === 'Total goals') return 1;
  if (market === 'Draw no bet') return 0.97;
  if (market === 'Match result') return 0.95;
  if (market === 'Both teams to score') return 0.92;
  return 0.9; // team goals and anything else
}
