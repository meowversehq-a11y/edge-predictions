import AsyncStorage from '@react-native-async-storage/async-storage';
import { Fixture, LiveMatch, Match } from '../engine/types';
import { apiError, parseFinished, parseFixtures, PastRow } from './afParse';

const BASE = 'https://v3.football.api-sports.io';
const MIN = 60000;
export class AFError extends Error { kind: string; constructor(m: string, kind: string) { super(m); this.kind = kind; } }

export type Usage = { remaining: number | null; limit: number | null };
let usage: Usage | null = null;
export const getUsage = () => usage;

const inflight = new Map<string, Promise<any>>();

async function call(key: string, path: string, params: Record<string, string | number>) {
  const qs = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  const res = await fetch(`${BASE}${path}?${qs}`, { headers: { 'x-apisports-key': key } });
  const rem = res.headers.get('x-ratelimit-requests-remaining'), lim = res.headers.get('x-ratelimit-requests-limit');
  if (rem != null) usage = { remaining: Number(rem), limit: lim != null ? Number(lim) : null };
  if (res.status === 429) throw new AFError('Too many requests per minute. Wait a minute and try again.', 'rate');
  let json: any;
  try { json = await res.json(); } catch { throw new AFError(`API-Football returned ${res.status}`, 'http'); }
  const err = apiError(json);
  if (err) throw new AFError(err.message, err.kind);
  if (!res.ok) throw new AFError(`API-Football returned ${res.status}`, 'http');
  return json;
}

/** Cache + de-duplicate: the same request is never sent twice inside its time-to-live or while one is in flight. */
async function cached<T>(ck: string, ttl: number, force: boolean, fetcher: () => Promise<T>): Promise<{ data: T; fromCache: boolean; stale: boolean }> {
  const raw = await AsyncStorage.getItem(ck);
  const hit: { at: number; data: T } | null = raw ? JSON.parse(raw) : null;
  if (hit && !force && Date.now() - hit.at < ttl) return { data: hit.data, fromCache: true, stale: false };
  let p = inflight.get(ck);
  if (!p) { p = fetcher().finally(() => inflight.delete(ck)); inflight.set(ck, p); }
  try {
    const data = await p;
    await AsyncStorage.setItem(ck, JSON.stringify({ at: Date.now(), data }));
    return { data, fromCache: false, stale: false };
  } catch (e) {
    if (hit) return { data: hit.data, fromCache: true, stale: true };
    throw e;
  }
}

const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };

/** All not-started fixtures worldwide on one local date (1 request, cached 30 min). */
async function pruneDays() {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('af:v1:day:'));
    const cutoff = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
    const old = keys.filter((k) => k.slice('af:v1:day:'.length) < cutoff);
    await Promise.all(old.map((k) => AsyncStorage.removeItem(k)));
  } catch {}
}

export async function loadDay(key: string, date: string, force = false): Promise<Fixture[]> {
  pruneDays();
  const r = await cached(`af:v1:day:${date}`, 30 * MIN, force, async () => parseFixtures(await call(key, '/fixtures', { date, timezone: tz() })).fixtures);
  return r.data;
}

/** A league-season's finished matches (1 request, cached 6 h). Early in a season it also borrows last season. */
const HIST_TTL = 6 * 60 * MIN;
/** Cached history without touching the network (free). */
export async function peekHistory(leagueId: number, season: number): Promise<Match[] | null> {
  const raw = await AsyncStorage.getItem(`af:v1:hist:${leagueId}:${season}`);
  if (!raw) return null;
  const hit = JSON.parse(raw);
  return Date.now() - hit.at < HIST_TTL ? hit.data : null;
}

export async function loadHistory(key: string, leagueId: number, season: number, force = false): Promise<{ matches: Match[]; fromCache: boolean }> {
  const r = await cached(`af:v1:hist:${leagueId}:${season}`, HIST_TTL, force, async () => {
    let matches = parseFixtures(await call(key, '/fixtures', { league: leagueId, season })).matches;
    if (matches.length < 80) {
      try { matches = [...parseFixtures(await call(key, '/fixtures', { league: leagueId, season: season - 1 })).matches, ...matches]; } catch (e: any) { if (e?.kind === 'daily') throw e; }
    }
    return matches;
  });
  return { matches: r.data, fromCache: r.fromCache };
}

/** Everything in play right now (1 request, not cached). */
export async function loadLiveAF(key: string): Promise<LiveMatch[]> {
  return parseFixtures(await call(key, '/fixtures', { live: 'all', timezone: tz() })).live;
}

/** Finished matches on one past date, worldwide (1 request). Old dates never change, so they are cached for a year. */
export async function loadPastDay(key: string, date: string): Promise<PastRow[]> {
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const ttl = date < yesterday ? 365 * 24 * 60 * MIN : 30 * MIN;
  return (await cached(`af:v1:past:${date}`, ttl, false, async () => parseFinished(await call(key, '/fixtures', { date, timezone: tz() })))).data;
}

export async function peekPastDay(date: string): Promise<PastRow[] | null> {
  const raw = await AsyncStorage.getItem(`af:v1:past:${date}`);
  if (!raw) return null;
  const hit = JSON.parse(raw);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  return date < yesterday || Date.now() - hit.at < 30 * MIN ? hit.data : null;
}
