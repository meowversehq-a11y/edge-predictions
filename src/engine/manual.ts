import { predict } from './predict';
import { Adjustments, League, Prediction, TeamProfile } from './types';

export type ManualInput = {
  home: string; away: string;
  hGF: number; hGA: number; aGF: number; aGA: number; // goals scored / conceded per game, from a website or screenshot
  hForm: string; aForm: string; // optional, e.g. WWDLW
  sample: number; // how many matches those averages come from
  leagueAvg: number; // average goals per team per game in that league (about 1.3 in most top leagues)
};

const K = 4; // same pull toward league average as the main model
const r2 = (x: number) => Math.round(x * 100) / 100;
const pts = (f: string) => f.split('').reduce((a, c) => a + (c === 'W' ? 3 : c === 'D' ? 1 : 0), 0);

export function manualLeague(i: ManualInput): League {
  const n = i.sample, avg = i.leagueAvg;
  const shrink = (x: number) => (x * n + K) / (n + K);
  const rating = (team: string, gf: number, ga: number) => ({ team, att: shrink(gf / avg), def: shrink(ga / avg), played: n });
  return {
    homeAvg: avg * 1.12, awayAvg: avg * 0.88,
    ratings: { [i.home]: rating(i.home, i.hGF, i.hGA), [i.away]: rating(i.away, i.aGF, i.aGA) },
    matches: [], fittedAt: new Date().toISOString(),
  };
}

function profile(team: string, form: string, gf: number, ga: number, att: number, def: number, n: number): TeamProfile {
  const S: string[] = [], W: string[] = [];
  if (att >= 1.15) S.push(`Strong attack: ${gf} goals/game, ${Math.round((att - 1) * 100)}% above league average`);
  if (att <= 0.87) W.push(`Toothless attack: only ${gf} goals/game, ${Math.round((1 - att) * 100)}% below average`);
  if (def <= 0.87) S.push(`Solid defence: ${ga} conceded/game, ${Math.round((1 - def) * 100)}% better than average`);
  if (def >= 1.15) W.push(`Leaky defence: ${ga} conceded/game, ${Math.round((def - 1) * 100)}% worse than average`);
  if (form.length >= 5 && pts(form) >= 11) S.push(`Hot form: ${form} (${pts(form)}/15 points)`);
  if (form.length >= 5 && pts(form) <= 4) W.push(`Poor form: ${form} (${pts(form)}/15 points)`);
  if (!S.length) S.push('No standout strength in the numbers you entered');
  if (!W.length) W.push('No clear weakness in the numbers you entered');
  return { team, played: n, formLast5: form.slice(-5), formLast10: form, pointsLast5: pts(form.slice(-5)), pointsLast10: pts(form), gfPerGame: gf, gaPerGame: ga, homePpg: 0, awayPpg: 0, cleanSheetPct: 0, failedToScorePct: 0, bttsPct: 0, over25Pct: 0, attack: r2(att), defence: r2(def), strengths: S, weaknesses: W };
}

/** Same engine as the live predictions, fed with numbers you typed in. Profile stats that need match lists are left at zero. */
export function manualPredict(i: ManualInput, adj: Adjustments = {}): { league: League; p: Prediction } {
  const league = manualLeague(i);
  const p = predict(league, i.home, i.away, adj);
  const h = league.ratings[i.home], a = league.ratings[i.away];
  p.homeProfile = profile(i.home, i.hForm, i.hGF, i.hGA, h.att, h.def, i.sample);
  p.awayProfile = profile(i.away, i.aForm, i.aGF, i.aGA, a.att, a.def, i.sample);
  return { league, p };
}
