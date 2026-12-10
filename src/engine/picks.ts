import { Fixture, Pick, Prediction, Risk } from './types';
import { marketWeight, RISK_CONFIG as C } from './risk';

export type Item = { f: Fixture; p: Prediction };
export type Row = { f: Fixture; p: Prediction; pick: Pick; score: number };
const pc = (x: number) => `${Math.round(x * 100)}%`;

/** Selection score = probability x data-confidence factor x market reliability. Shown to the user in Settings. */
export const selectionScore = (pick: Pick, confidence: number) => pick.prob * (0.5 + 0.5 * (confidence / 100)) * marketWeight(pick.market);

/** Best pick per match inside one risk category (one per match, so correlated lines like Over 1.5 / Over 2.5 never double up). */
export function rowsForRisk(items: Item[], risk: Risk): Row[] {
  const out: Row[] = [];
  for (const { f, p } of items) {
    let best: Row | null = null;
    for (const pick of p.picks) {
      if (pick.risk !== risk) continue;
      if (risk === 'HIGH' && pick.prob < C.highMinProb) continue;
      const score = selectionScore(pick, p.confidence);
      if (!best || score > best.score) best = { f, p, pick, score };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.score - a.score);
}

export type TopFilter = 'all' | 'low' | 'medium' | 'goals' | 'result';
const isGoals = (m: string) => m === 'Total goals' || m === 'Both teams to score' || m.endsWith(' goals');
const isResult = (m: string) => m === 'Match result' || m === 'Double chance' || m === 'Draw no bet';

export function topRows(items: Item[], filter: TopFilter): Row[] {
  const out: Row[] = [];
  for (const { f, p } of items) {
    if (p.confidence < C.topMinConf) continue;
    let best: Row | null = null;
    for (const pick of p.picks) {
      if (pick.risk === 'HIGH' || pick.prob < C.topMinProb || pick.market === 'Correct score') continue;
      if (filter === 'low' && pick.risk !== 'LOW') continue;
      if (filter === 'medium' && pick.risk !== 'MEDIUM') continue;
      if (filter === 'goals' && !isGoals(pick.market)) continue;
      if (filter === 'result' && !isResult(pick.market)) continue;
      const score = selectionScore(pick, p.confidence);
      if (!best || score > best.score) best = { f, p, pick, score };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Plain-language reasons, built only from numbers the model actually has. */
export function why(pick: Pick, p: Prediction): string[] {
  const hp = p.homeProfile, ap = p.awayProfile;
  const out = [`The model gives this ${pc(pick.prob)} (fair odds ${pick.fairOdds.toFixed(2)}) from expected goals of ${p.homeXg} for ${p.home} and ${p.awayXg} for ${p.away}.`];
  if (pick.market === 'Total goals' || pick.market.endsWith(' goals')) {
    out.push(`${p.home} score ${hp.gfPerGame} and concede ${hp.gaPerGame} per game; ${p.away} score ${ap.gfPerGame} and concede ${ap.gaPerGame}. Over 2.5 goals happened in ${hp.over25Pct}% of ${p.home}'s games and ${ap.over25Pct}% of ${p.away}'s.`);
  } else if (pick.market === 'Both teams to score') {
    out.push(`Both teams scored in ${hp.bttsPct}% of ${p.home}'s games and ${ap.bttsPct}% of ${p.away}'s. They failed to score in ${hp.failedToScorePct}% and ${ap.failedToScorePct}% of games.`);
  } else {
    out.push(`Attack/defence ratings (1.00 is league average, lower defence is better): ${p.home} ${hp.attack}/${hp.defence}, ${p.away} ${ap.attack}/${ap.defence}. Recent form: ${p.home} ${hp.formLast5 || 'n/a'}, ${p.away} ${ap.formLast5 || 'n/a'}.`);
  }
  out.push(`Built from ${hp.played} matches for ${p.home} and ${ap.played} for ${p.away}. Data confidence: ${p.confidenceLabel}.`);
  return out;
}

export const shortReason = (pick: Pick, p: Prediction) => why(pick, p)[1];

export function wrong(pick: Pick, p: Prediction): string[] {
  const out: string[] = [];
  const sample = Math.min(p.homeProfile.played, p.awayProfile.played);
  out.push(`Even at ${pc(pick.prob)}, a pick like this misses about ${Math.round((1 - pick.prob) * 100)} times in 100.`);
  out.push('Injuries, suspensions and expected line-ups are not in the model yet. A missing key player can change the match.');
  if (sample < 20) out.push(`Only ${sample} matches of data for the thinner team, so its ratings can still move a lot.`);
  if (!p.h2h.played) out.push('No earlier meetings in the loaded data, so head-to-head gives no extra signal.');
  if (pick.market === 'Total goals' || pick.market === 'Both teams to score' || pick.market.endsWith(' goals')) out.push('Goal markets swing on one early goal, a red card or a team switching to defend a lead.');
  else out.push('Cup-style motivation, rotation after midweek games and travel are not modelled.');
  return out;
}
