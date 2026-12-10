import { Adjustments, League, Match, TeamRating } from './types';

const DAY = 86400000;
const HALF_LIFE_DAYS = 150; // older matches count less
const PRIOR_K = 4; // pseudo-goals pulling thin samples toward league average
export const RHO = -0.08; // Dixon-Coles low-score correlation
export const MAX_GOALS = 10;

export function fitLeague(matches: Match[], now: Date = new Date()): League {
  const ms = matches.filter((m) => Number.isFinite(m.hg) && Number.isFinite(m.ag));
  const xi = Math.LN2 / HALF_LIFE_DAYS;
  const w = ms.map((m) => Math.exp(-xi * Math.max(0, (now.getTime() - new Date(m.date).getTime()) / DAY)));

  const teams = Array.from(new Set(ms.flatMap((m) => [m.home, m.away])));
  const sumW = w.reduce((a, b) => a + b, 0) || 1;
  const homeAvg = ms.reduce((a, m, i) => a + w[i] * m.hg, 0) / sumW || 1.4;
  const awayAvg = ms.reduce((a, m, i) => a + w[i] * m.ag, 0) / sumW || 1.15;

  const att: Record<string, number> = {};
  const def: Record<string, number> = {};
  teams.forEach((t) => ((att[t] = 1), (def[t] = 1)));

  for (let iter = 0; iter < 60; iter++) {
    const gf: Record<string, number> = {};
    const ga: Record<string, number> = {};
    const expF: Record<string, number> = {};
    const expA: Record<string, number> = {};
    teams.forEach((t) => ((gf[t] = 0), (ga[t] = 0), (expF[t] = 0), (expA[t] = 0)));
    ms.forEach((m, i) => {
      gf[m.home] += w[i] * m.hg;
      ga[m.home] += w[i] * m.ag;
      gf[m.away] += w[i] * m.ag;
      ga[m.away] += w[i] * m.hg;
      expF[m.home] += w[i] * homeAvg * def[m.away];
      expA[m.home] += w[i] * awayAvg * att[m.away];
      expF[m.away] += w[i] * awayAvg * def[m.home];
      expA[m.away] += w[i] * homeAvg * att[m.home];
    });
    const newAtt: Record<string, number> = {};
    const newDef: Record<string, number> = {};
    teams.forEach((t) => {
      newAtt[t] = (gf[t] + PRIOR_K) / (expF[t] + PRIOR_K);
      newDef[t] = (ga[t] + PRIOR_K) / (expA[t] + PRIOR_K);
    });
    const mA = teams.reduce((a, t) => a + newAtt[t], 0) / teams.length || 1;
    const mD = teams.reduce((a, t) => a + newDef[t], 0) / teams.length || 1;
    teams.forEach((t) => {
      att[t] = newAtt[t] / mA;
      def[t] = newDef[t] / mD;
    });
  }

  const ratings: Record<string, TeamRating> = {};
  teams.forEach((t) => {
    ratings[t] = {
      team: t,
      att: att[t],
      def: def[t],
      played: ms.filter((m) => m.home === t || m.away === t).length,
    };
  });
  return { homeAvg, awayAvg, ratings, matches: ms, fittedAt: now.toISOString() };
}

export function expectedGoals(league: League, home: string, away: string, adj: Adjustments = {}) {
  const h = league.ratings[home] ?? { att: 1, def: 1, played: 0, team: home };
  const a = league.ratings[away] ?? { att: 1, def: 1, played: 0, team: away };
  // Absentees: a missing key attacker trims scoring; a missing key defender raises goals conceded.
  const hAtt = h.att * (adj.homeAttackerOut ? 0.9 : 1);
  const aAtt = a.att * (adj.awayAttackerOut ? 0.9 : 1);
  const hDef = h.def * (adj.homeDefenderOut ? 1.1 : 1);
  const aDef = a.def * (adj.awayDefenderOut ? 1.1 : 1);
  return {
    lh: Math.max(0.15, league.homeAvg * hAtt * aDef),
    la: Math.max(0.15, league.awayAvg * aAtt * hDef),
  };
}

function poissonPmf(lambda: number, kMax: number): number[] {
  const out = [Math.exp(-lambda)];
  for (let k = 1; k <= kMax; k++) out.push((out[k - 1] * lambda) / k);
  return out;
}

export function scoreMatrix(lh: number, la: number): number[][] {
  const ph = poissonPmf(lh, MAX_GOALS);
  const pa = poissonPmf(la, MAX_GOALS);
  const m: number[][] = [];
  let total = 0;
  for (let i = 0; i <= MAX_GOALS; i++) {
    m.push([]);
    for (let j = 0; j <= MAX_GOALS; j++) {
      let tau = 1;
      if (i === 0 && j === 0) tau = 1 - lh * la * RHO;
      else if (i === 0 && j === 1) tau = 1 + lh * RHO;
      else if (i === 1 && j === 0) tau = 1 + la * RHO;
      else if (i === 1 && j === 1) tau = 1 - RHO;
      const p = Math.max(0, ph[i] * pa[j] * tau);
      m[i].push(p);
      total += p;
    }
  }
  return m.map((row) => row.map((p) => p / total));
}
