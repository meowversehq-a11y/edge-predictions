import { expectedGoals } from './model';
import { Adjustments, League, LivePrediction } from './types';

function pmf(lambda: number, kMax: number) {
  const out = [Math.exp(-lambda)];
  for (let k = 1; k <= kMax; k++) out.push((out[k - 1] * lambda) / k);
  return out;
}

/** Approximate match minute from kickoff time when the API gives none. */
export function estimateMinute(kickoffIso: string, status: string, now = Date.now()) {
  if (status === 'PAUSED') return 45;
  const elapsed = (now - new Date(kickoffIso).getTime()) / 60000;
  if (elapsed <= 47) return Math.max(1, Math.round(elapsed));
  return Math.min(90, Math.max(46, Math.round(elapsed - 15))); // minus half-time break
}

/**
 * In-play estimate: the goals still to come follow the same expected-goals model, scaled by the time left,
 * then added to the current score. Ignores red cards and tactical changes.
 */
export function predictLive(league: League, home: string, away: string, hg: number, ag: number, minute: number, adj: Adjustments = {}): LivePrediction {
  const { lh, la } = expectedGoals(league, home, away, adj);
  const left = Math.max(0.01, Math.min(1, (90 - minute) / 90));
  const K = 10;
  const ph = pmf(lh * left, K);
  const pa = pmf(la * left, K);
  let p1 = 0, pX = 0, p2 = 0, btts = 0;
  const totals: number[] = new Array(hg + ag + 2 * K + 2).fill(0);
  let best = { s: `${hg}-${ag}`, p: -1 };
  for (let i = 0; i <= K; i++)
    for (let j = 0; j <= K; j++) {
      const p = ph[i] * pa[j];
      const fh = hg + i, fa = ag + j;
      if (fh > fa) p1 += p; else if (fh === fa) pX += p; else p2 += p;
      if (fh > 0 && fa > 0) btts += p;
      totals[fh + fa] += p;
      if (p > best.p) best = { s: `${fh}-${fa}`, p };
    }
  const norm = p1 + pX + p2;
  const over: Record<string, number> = {};
  [0.5, 1.5, 2.5, 3.5, 4.5].forEach((line) => {
    over[String(line)] = totals.reduce((a, p, g) => a + (g > line ? p : 0), 0) / norm;
  });
  return { p1: p1 / norm, pX: pX / norm, p2: p2 / norm, bttsYes: btts / norm, over, mostLikelyFinal: best.s };
}
