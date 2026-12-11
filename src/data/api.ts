import AsyncStorage from '@react-native-async-storage/async-storage';
import { estimateMinute } from '../engine/live';
import { Fixture, LiveMatch, Match } from '../engine/types';
import { sleep } from '../util/dates';
import { compOf } from './competitions';

const BASE = 'https://api.football-data.org/v4';
const TTL_MS = 3 * 60 * 60 * 1000; // free plan: 10 calls/min, so cache hard

export type CompetitionData = { matches: Match[]; fixtures: Fixture[]; stale: boolean; fetchedAt: number };

export function currentSeasonYear(now = new Date()) {
  return now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
}

// Free plan allows 10 requests a minute. Every call waits its turn so a burst of leagues never gets refused.
const stamps: number[] = [];
async function throttle() {
  for (;;) {
    const now = Date.now();
    while (stamps.length && now - stamps[0] > 60000) stamps.shift();
    if (stamps.length < 9) { stamps.push(now); return; }
    await sleep(60000 - (now - stamps[0]) + 250);
  }
}

const png = (u?: string) => (u && /\.png($|\?)/i.test(u) ? u : undefined); // the app cannot draw .svg crests

function parse(json: any, code: string): { matches: Match[]; fixtures: Fixture[] } {
  const info = compOf(code);
  const matches: Match[] = [];
  const fixtures: Fixture[] = [];
  for (const m of json?.matches ?? []) {
    const home = m.homeTeam?.shortName || m.homeTeam?.name;
    const away = m.awayTeam?.shortName || m.awayTeam?.name;
    if (!home || !away) continue;
    if (m.status === 'FINISHED' && m.score?.fullTime?.home != null) {
      matches.push({ id: String(m.id), date: m.utcDate, home, away, hg: m.score.fullTime.home, ag: m.score.fullTime.away });
    } else if (m.status === 'SCHEDULED' || m.status === 'TIMED') {
      fixtures.push({ id: String(m.id), date: m.utcDate, home, away, matchday: m.matchday, leagueKey: code, league: info?.name ?? code, country: info?.country, homeLogo: png(m.homeTeam?.crest), awayLogo: png(m.awayTeam?.crest) });
    }
  }
  return { matches, fixtures };
}

async function fetchSeason(code: string, season: number, token: string) {
  await throttle();
  const res = await fetch(`${BASE}/competitions/${code}/matches?season=${season}`, { headers: { 'X-Auth-Token': token } });
  if (res.status === 403) throw new Error('This competition is not available on your football-data.org plan.');
  if (res.status === 429) throw new Error('Rate limit reached (10 requests/minute on the free plan). Wait a minute and pull to refresh.');
  if (res.status === 401) throw new Error('Invalid API token. Check it in Settings.');
  if (!res.ok) throw new Error(`football-data.org returned ${res.status}`);
  return parse(await res.json(), code);
}

export async function loadCompetition(code: string, token: string, force = false): Promise<CompetitionData> {
  const key = `fd:v2:${code}`;
  const cachedRaw = await AsyncStorage.getItem(key);
  const cached: CompetitionData | null = cachedRaw ? JSON.parse(cachedRaw) : null;
  if (cached && !force && Date.now() - cached.fetchedAt < TTL_MS) return { ...cached, stale: false };
  try {
    const season = currentSeasonYear();
    const cur = await fetchSeason(code, season, token);
    let matches = cur.matches;
    if (matches.length < 80) {
      // Early in a season ratings are thin, so blend in last season (older matches are down-weighted by the model).
      try { matches = [...(await fetchSeason(code, season - 1, token)).matches, ...matches]; } catch {}
    }
    const out: CompetitionData = { matches, fixtures: cur.fixtures, stale: false, fetchedAt: Date.now() };
    await AsyncStorage.setItem(key, JSON.stringify(out));
    return out;
  } catch (e) {
    if (cached) return { ...cached, stale: true };
    throw e;
  }
}

/** Every match in play right now across the competitions on your plan, in one request. */
export async function loadLive(token: string): Promise<LiveMatch[]> {
  await throttle();
  const res = await fetch(`${BASE}/matches?status=IN_PLAY,PAUSED`, { headers: { 'X-Auth-Token': token } });
  if (res.status === 429) throw new Error('Rate limit reached. Live scores will retry in a minute.');
  if (!res.ok) throw new Error(`Live scores unavailable (${res.status})`);
  const json: any = await res.json();
  const out: LiveMatch[] = [];
  for (const m of json?.matches ?? []) {
    const home = m.homeTeam?.shortName || m.homeTeam?.name;
    const away = m.awayTeam?.shortName || m.awayTeam?.name;
    if (!home || !away) continue;
    const status = m.status === 'PAUSED' ? 'PAUSED' : 'IN_PLAY';
    out.push({
      id: String(m.id), date: m.utcDate, home, away,
      hg: m.score?.fullTime?.home ?? m.score?.halfTime?.home ?? 0,
      ag: m.score?.fullTime?.away ?? m.score?.halfTime?.away ?? 0,
      minute: typeof m.minute === 'number' ? m.minute : estimateMinute(m.utcDate, status),
      status, leagueKey: m.competition?.code, league: m.competition?.name,
    });
  }
  return out;
}
