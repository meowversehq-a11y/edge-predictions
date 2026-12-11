import { Fixture, LiveMatch, Match } from '../engine/types';

export const leagueKey = (id: number, season: number) => `${id}-${season}`;
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** API-Football answers HTTP 200 even for errors; they come in an `errors` array or object. */
export function apiError(json: any): { message: string; kind: 'rate' | 'daily' | 'plan' | 'token' | 'other' } | null {
  const e = json?.errors;
  if (!e) return null;
  const keys = Array.isArray(e) ? [] : Object.keys(e);
  const vals = (Array.isArray(e) ? e : Object.values(e)).filter(Boolean).map(String);
  if (!vals.length) return null;
  const kind = keys.includes('rateLimit') ? 'rate' : keys.includes('requests') ? 'daily' : keys.includes('plan') ? 'plan' : keys.includes('token') ? 'token' : 'other';
  return { message: vals.join(' '), kind };
}

const FINISHED = ['FT', 'AET', 'PEN'];
const UPCOMING = ['NS', 'TBD'];
const LIVE = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE'];

export function parseFixtures(json: any): { fixtures: Fixture[]; matches: Match[]; live: LiveMatch[] } {
  const fixtures: Fixture[] = [], matches: Match[] = [], live: LiveMatch[] = [];
  for (const r of json?.response ?? []) {
    const home = r?.teams?.home?.name, away = r?.teams?.away?.name, st = r?.fixture?.status?.short;
    if (!home || !away || !r?.fixture?.id) continue;
    const lk = r.league?.id != null && r.league?.season != null ? leagueKey(r.league.id, r.league.season) : undefined;
    const id = String(r.fixture.id), date = r.fixture.date;
    if (FINISHED.includes(st) && r.goals?.home != null && r.goals?.away != null) {
      matches.push({ id, date, home, away, hg: r.goals.home, ag: r.goals.away });
    } else if (UPCOMING.includes(st)) {
      fixtures.push({ id, date, home, away, leagueKey: lk, league: r.league?.name, country: r.league?.country, leagueLogo: r.league?.logo, homeLogo: r.teams.home.logo, awayLogo: r.teams.away.logo });
    } else if (LIVE.includes(st)) {
      live.push({ id, date, home, away, hg: r.goals?.home ?? 0, ag: r.goals?.away ?? 0, minute: st === 'HT' ? 45 : (r.fixture.status.elapsed ?? 1), status: st === 'HT' ? 'PAUSED' : 'IN_PLAY', leagueKey: lk, league: r.league?.name });
    }
  }
  return { fixtures, matches, live };
}

/** Compact finished-match row: [leagueId, 'YYYY-MM-DD', home, away, homeGoals, awayGoals]. Small enough to cache 60 days of the whole world. */
export type PastRow = [number, string, string, string, number, number];
export function parseFinished(json: any): PastRow[] {
  const out: PastRow[] = [];
  for (const r of json?.response ?? []) {
    const st = r?.fixture?.status?.short;
    if (!FINISHED.includes(st) || r?.goals?.home == null || r?.goals?.away == null || r?.league?.id == null) continue;
    const h = r?.teams?.home?.name, a = r?.teams?.away?.name;
    if (h && a) out.push([r.league.id, String(r.fixture.date).slice(0, 10), h, a, r.goals.home, r.goals.away]);
  }
  return out;
}
