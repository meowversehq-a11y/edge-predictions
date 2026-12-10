import { expectedGoals, scoreMatrix } from './model';
import { classify, RISK_CONFIG } from './risk';
import { Adjustments, League, Match, Pick, Prediction, Risk, TeamProfile } from './types';

const r2 = (x: number) => Math.round(x * 100) / 100;
export const fairOdds = (p: number) => (p > 0 ? r2(1 / p) : 0);

export function riskOf(p: number): Risk {
  if (p >= 0.7) return 'LOW';
  if (p >= 0.5) return 'MEDIUM';
  return 'HIGH';
}

function pts(m: Match, team: string) {
  const gf = m.home === team ? m.hg : m.ag;
  const ga = m.home === team ? m.ag : m.hg;
  return gf > ga ? 3 : gf === ga ? 1 : 0;
}

function recent(league: League, team: string, n: number) {
  return league.matches
    .filter((m) => m.home === team || m.away === team)
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
    .slice(0, n);
}

export function profile(league: League, team: string): TeamProfile {
  const all = league.matches.filter((m) => m.home === team || m.away === team);
  const played = all.length;
  const l5 = recent(league, team, 5);
  const l10 = recent(league, team, 10);
  const letter = (m: Match) => ['L', 'D', 'W'][pts(m, team) === 3 ? 2 : pts(m, team) === 1 ? 1 : 0];
  const gf = (m: Match) => (m.home === team ? m.hg : m.ag);
  const ga = (m: Match) => (m.home === team ? m.ag : m.hg);
  const pct = (c: number) => (played ? Math.round((c / played) * 100) : 0);
  const homeG = all.filter((m) => m.home === team);
  const awayG = all.filter((m) => m.away === team);
  const ppg = (g: Match[]) => (g.length ? r2(g.reduce((a, m) => a + pts(m, team), 0) / g.length) : 0);
  const r = league.ratings[team] ?? { att: 1, def: 1 };

  const p: TeamProfile = {
    team,
    played,
    formLast5: l5.map(letter).join(''),
    formLast10: l10.map(letter).join(''),
    pointsLast5: l5.reduce((a, m) => a + pts(m, team), 0),
    pointsLast10: l10.reduce((a, m) => a + pts(m, team), 0),
    gfPerGame: played ? r2(all.reduce((a, m) => a + gf(m), 0) / played) : 0,
    gaPerGame: played ? r2(all.reduce((a, m) => a + ga(m), 0) / played) : 0,
    homePpg: ppg(homeG),
    awayPpg: ppg(awayG),
    cleanSheetPct: pct(all.filter((m) => ga(m) === 0).length),
    failedToScorePct: pct(all.filter((m) => gf(m) === 0).length),
    bttsPct: pct(all.filter((m) => gf(m) > 0 && ga(m) > 0).length),
    over25Pct: pct(all.filter((m) => m.hg + m.ag > 2.5).length),
    attack: r2(r.att),
    defence: r2(r.def),
    strengths: [],
    weaknesses: [],
  };

  const S = p.strengths;
  const W = p.weaknesses;
  if (r.att >= 1.15) S.push(`Strong attack: ${p.gfPerGame} goals/game, ${Math.round((r.att - 1) * 100)}% above league average`);
  if (r.att <= 0.87) W.push(`Toothless attack: only ${p.gfPerGame} goals/game, ${Math.round((1 - r.att) * 100)}% below average`);
  if (r.def <= 0.87) S.push(`Solid defence: ${p.gaPerGame} conceded/game, ${Math.round((1 - r.def) * 100)}% better than average`);
  if (r.def >= 1.15) W.push(`Leaky defence: ${p.gaPerGame} conceded/game, ${Math.round((r.def - 1) * 100)}% worse than average`);
  if (p.cleanSheetPct >= 40) S.push(`Keeps clean sheets often (${p.cleanSheetPct}% of games)`);
  if (p.failedToScorePct >= 30) W.push(`Fails to score in ${p.failedToScorePct}% of games`);
  if (l5.length >= 5 && p.pointsLast5 >= 11) S.push(`Hot form: ${p.formLast5} (${p.pointsLast5}/15 points)`);
  if (l5.length >= 5 && p.pointsLast5 <= 4) W.push(`Poor form: ${p.formLast5} (${p.pointsLast5}/15 points)`);
  if (homeG.length >= 4 && p.homePpg >= 2.2) S.push(`Fortress at home: ${p.homePpg} points/game`);
  if (awayG.length >= 4 && p.awayPpg <= 0.8) W.push(`Weak travellers: ${p.awayPpg} points/game away`);
  if (awayG.length >= 4 && p.awayPpg >= 1.8) S.push(`Strong away record: ${p.awayPpg} points/game`);
  if (homeG.length >= 4 && p.homePpg <= 1.0) W.push(`Struggles at home: ${p.homePpg} points/game`);
  if (p.bttsPct >= 60) S.push(`Open games: both teams score in ${p.bttsPct}% of matches`);
  if (!S.length) S.push('No standout strength in the numbers');
  if (!W.length) W.push('No clear weakness in the numbers');
  return p;
}

function h2hOf(league: League, home: string, away: string) {
  const g = league.matches.filter(
    (m) => (m.home === home && m.away === away) || (m.home === away && m.away === home),
  );
  let hw = 0, d = 0, aw = 0, goals = 0;
  g.forEach((m) => {
    const hg = m.home === home ? m.hg : m.ag;
    const ag = m.home === home ? m.ag : m.hg;
    goals += hg + ag;
    if (hg > ag) hw++;
    else if (hg === ag) d++;
    else aw++;
  });
  return { played: g.length, homeWins: hw, draws: d, awayWins: aw, avgGoals: g.length ? r2(goals / g.length) : 0 };
}

export function predict(league: League, home: string, away: string, adj: Adjustments = {}): Prediction {
  const { lh, la } = expectedGoals(league, home, away, adj);
  const m = scoreMatrix(lh, la);
  let p1 = 0, pX = 0, p2 = 0, btts = 0;
  const totals: number[] = new Array(m.length * 2).fill(0);
  const scores: { score: string; prob: number }[] = [];
  for (let i = 0; i < m.length; i++)
    for (let j = 0; j < m[i].length; j++) {
      const p = m[i][j];
      if (i > j) p1 += p;
      else if (i === j) pX += p;
      else p2 += p;
      if (i > 0 && j > 0) btts += p;
      totals[i + j] += p;
      scores.push({ score: `${i}-${j}`, prob: p });
    }
  const over: Record<string, number> = {};
  [0.5, 1.5, 2.5, 3.5, 4.5].forEach((line) => {
    over[String(line)] = totals.reduce((a, p, g) => a + (g > line ? p : 0), 0);
  });
  scores.sort((a, b) => b.prob - a.prob);

  const hr = league.ratings[home];
  const ar = league.ratings[away];
  const sample = Math.min(hr?.played ?? 0, ar?.played ?? 0);
  const confidence = Math.round(Math.min(100, (sample / 20) * 100));
  const confidenceLabel = confidence >= 70 ? 'High' : confidence >= 40 ? 'Medium' : 'Low';

  const cand: Pick[] = [];
  const add = (market: string, selection: string, prob: number) =>
    cand.push({ market, selection, prob, fairOdds: fairOdds(prob), risk: classify(market, prob, confidence) });
  add('Match result', `${home} win`, p1);
  add('Match result', 'Draw', pX);
  add('Match result', `${away} win`, p2);
  add('Double chance', `${home} or draw`, p1 + pX);
  add('Double chance', `${away} or draw`, p2 + pX);
  add('Double chance', `${home} or ${away}`, p1 + p2);
  add('Draw no bet', home, p1 / (p1 + p2));
  add('Draw no bet', away, p2 / (p1 + p2));
  add('Both teams to score', 'Yes', btts);
  add('Both teams to score', 'No', 1 - btts);
  [0.5, 1.5, 2.5, 3.5, 4.5].forEach((l) => {
    add('Total goals', `Over ${l}`, over[String(l)]);
    add('Total goals', `Under ${l}`, 1 - over[String(l)]);
  });
  add(`${home} goals`, 'Over 0.5', 1 - Math.exp(-lh));
  add(`${away} goals`, 'Over 0.5', 1 - Math.exp(-la));
  scores.slice(0, 3).forEach((s) => add('Correct score', s.score, s.prob));

  // Only keep picks that pay something: a 97% pick at odds 1.03 is not a prediction.
  const useful = cand.filter((c) => c.prob >= 0.12 && c.fairOdds >= 1.15);
  const sorted = [...useful].sort((a, b) => b.prob - a.prob);
  // Labels follow the transparent risk rules in risk.ts, so "Safest" can never be a high-risk pick.
  const safest = sorted.find((c) => c.risk === 'LOW' && c.prob < 0.85) ?? null;
  const balanced = sorted.find((c) => c.risk === 'MEDIUM') ?? null;
  const bold = sorted.find((c) => c.risk === 'HIGH' && c.prob >= 0.15 && c.market !== 'Correct score') ?? null;

  return {
    home, away,
    homeXg: r2(lh), awayXg: r2(la), totalXg: r2(lh + la),
    p1, pX, p2, bttsYes: btts, over,
    doubleChance: { x1: p1 + pX, x12: p1 + p2, x2: p2 + pX },
    drawNoBet: { home: p1 / (p1 + p2), away: p2 / (p1 + p2) },
    topScores: scores.slice(0, 5),
    mostLikely: scores[0].score,
    confidence, confidenceLabel, enoughData: sample >= RISK_CONFIG.minSample,
    picks: sorted,
    safest, balanced, bold,
    homeProfile: profile(league, home),
    awayProfile: profile(league, away),
    h2h: h2hOf(league, home, away),
  };
}

export function valueEdge(prob: number, bookOdds: number) {
  return Math.round((prob * bookOdds - 1) * 1000) / 10; // expected return per unit stake, in %
}
