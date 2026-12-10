import AsyncStorage from '@react-native-async-storage/async-storage';
import { estimateMinute } from '../engine/live';
import { Fixture, LiveMatch, Match } from '../engine/types';

const BASE = 'https://api.football-data.org/v4';
const TTL_MS = 3 * 60 * 60 * 1000; // football-data.org free tier: 10 calls/min, so cache hard

export type CompetitionData = { matches: Match[]; fixtures: Fixture[]; stale: boolean; fetchedAt: number };

export function currentSeasonYear(now = new Date()) {
  return now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
}

function parse(json: any): { matches: Match[]; fixtures: Fixture[] } {
  const matches: Match[] = [];
  const fixtures: Fixture[] = [];
  for (const m of json?.matches ?? []) {
    const home = m.homeTeam?.shortName || m.homeTeam?.name;
    const away = m.awayTeam?.shortName || m.awayTeam?.name;
    if (!home || !away) continue;
    if (m.status === 'FINISHED' && m.score?.fullTime?.home != null) {
      matches.push({ id: String(m.id), date: m.utcDate, home, away, hg: m.score.fullTime.home, ag: m.score.fullTime.away });
    } else if (m.status === 'SCHEDULED' || m.status === 'TIMED') {
      fixtures.push({ id: String(m.id), date: m.utcDate, home, away, matchday: m.matchday });
    }
  }
  return { matches, fixtures };
}

async function fetchSeason(code: string, season: number, token: string) {
  const res = await fetch(`${BASE}/competitions/${code}/matches?season=${season}`, { headers: { 'X-Auth-Token': token } });
  if (res.status === 403) throw new Error('This competition is not available on your football-data.org plan.');
  if (res.status === 429) throw new Error('Rate limit reached (10 requests/minute on the free plan). Wait a minute and pull to refresh.');
  if (res.status === 401) throw new Error('Invalid API token. Check it in Settings.');
  if (!res.ok) throw new Error(`football-data.org returned ${res.status}`);
  return parse(await res.json());
}

export async function loadCompetition(code: string, token: string, force = false): Promise<CompetitionData> {
  const key = `fd:v1:${code}`;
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

/** Matches in play right now. Not cached. The free plan delays scores by a few minutes. */
export async function loadLive(code: string, token: string): Promise<LiveMatch[]> {
  const res = await fetch(`${BASE}/competitions/${code}/matches?status=IN_PLAY,PAUSED`, { headers: { 'X-Auth-Token': token } });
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
      status,
    });
  }
  return out;
}
