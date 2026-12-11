import AsyncStorage from '@react-native-async-storage/async-storage';
import { fitLeague } from './model';
import { predict } from './predict';
import { rowsForRisk } from './picks';
import { settlePick, Outcome } from './settle';
import { Fixture, Match, Risk } from './types';
import { sleep } from '../util/dates';

export const MODEL_VERSION = 'poisson-dc-1.0';
export type Rec = {
  key: string; id: string; comp: string; date: string; home: string; away: string;
  market: string; selection: string; prob: number; risk: Risk; conf: number;
  madeAt: string; model: string; result?: Outcome; score?: string; backtest?: boolean;
};

const KEY = 'edge:history:v1';
export const loadHistory = async (): Promise<Rec[]> => { try { return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]'); } catch { return []; } };
export const saveHistory = (r: Rec[]) => AsyncStorage.setItem(KEY, JSON.stringify(r));
export const clearHistory = () => AsyncStorage.removeItem(KEY);

/** Save the best pick of each risk tier for matches that have not kicked off. Existing records are never changed. */
export function record(recs: Rec[], items: { f: Fixture; p: ReturnType<typeof predict> }[], now = new Date()): Rec[] {
  const have = new Set(recs.map((r) => r.key));
  const add: Rec[] = [];
  for (const risk of ['LOW', 'MEDIUM', 'HIGH'] as Risk[]) {
    for (const row of rowsForRisk(items, risk)) {
      if (+new Date(row.f.date) <= +now) continue; // nothing is saved after kickoff
      const key = `${row.f.id}:${risk}`;
      if (have.has(key)) continue;
      add.push({ key, id: row.f.id, comp: row.f.leagueKey ?? '', date: row.f.date, home: row.f.home, away: row.f.away, market: row.pick.market, selection: row.pick.selection, prob: row.pick.prob, risk, conf: row.p.confidence, madeAt: now.toISOString(), model: MODEL_VERSION });
    }
  }
  return add.length ? [...recs, ...add] : recs;
}

/** Fill in results for saved predictions whose match has finished. */
export function settleAll(recs: Rec[], finished: Match[]): Rec[] {
  const byId = new Map(finished.map((m) => [m.id, m]));
  let changed = false;
  const out = recs.map((r) => {
    if (r.result) return r;
    const m = byId.get(r.id);
    if (!m) return r;
    const result = settlePick(r.market, r.selection, r.home, r.away, m.hg, m.ag);
    if (!result) return r;
    changed = true;
    return { ...r, result, score: `${m.hg}-${m.ag}` };
  });
  return changed ? out : recs;
}

/** Walk-forward test: for each past day, fit the model only on matches before that day, predict, then score. No peeking. */
export async function backtest(comp: string, matches: Match[], days: number, now = new Date(), onTick?: () => void): Promise<Rec[]> {
  const cutoff = +now - days * 86400000;
  const byDay = new Map<string, Match[]>();
  matches.filter((m) => +new Date(m.date) >= cutoff).forEach((m) => { const d = m.date.slice(0, 10); byDay.set(d, [...(byDay.get(d) ?? []), m]); });
  const out: Rec[] = [];
  for (const day of [...byDay.keys()].sort()) {
    const start = new Date(`${day}T00:00:00Z`);
    const prior = matches.filter((m) => +new Date(m.date) < +start);
    if (prior.length < 40) continue;
    const lg = fitLeague(prior, start);
    const items = byDay.get(day)!.map((m) => ({ f: { id: m.id, date: m.date, home: m.home, away: m.away, leagueKey: comp } as Fixture, p: predict(lg, m.home, m.away), m }));
    for (const risk of ['LOW', 'MEDIUM', 'HIGH'] as Risk[]) {
      for (const row of rowsForRisk(items.filter((x) => x.p.enoughData), risk)) {
        const m = items.find((x) => x.f.id === row.f.id)!.m;
        const result = settlePick(row.pick.market, row.pick.selection, m.home, m.away, m.hg, m.ag);
        if (!result) continue;
        out.push({ key: `${m.id}:${risk}`, id: m.id, comp, date: m.date, home: m.home, away: m.away, market: row.pick.market, selection: row.pick.selection, prob: row.pick.prob, risk, conf: row.p.confidence, madeAt: start.toISOString(), model: MODEL_VERSION, result, score: `${m.hg}-${m.ag}`, backtest: true });
      }
    }
    onTick?.();
    await sleep(0); // keep the screen responsive
  }
  return out;
}

export type Stats = {
  total: number; correct: number; accuracy: number | null; brier: number | null; logLoss: number | null;
  byRisk: Record<Risk, { n: number; acc: number | null }>;
  byMarket: { market: string; n: number; acc: number }[];
  byDay: { day: string; n: number; acc: number }[];
  calibration: { bucket: string; n: number; predicted: number; actual: number }[];
};

export function summarize(recs: Rec[]): Stats {
  const done = recs.filter((r) => r.result === 'W' || r.result === 'L'); // pushes are not counted either way
  const win = (r: Rec) => (r.result === 'W' ? 1 : 0);
  const acc = (xs: Rec[]) => (xs.length ? xs.reduce((a, r) => a + win(r), 0) / xs.length : null);
  const byRisk = {} as Stats['byRisk'];
  (['LOW', 'MEDIUM', 'HIGH'] as Risk[]).forEach((k) => { const xs = done.filter((r) => r.risk === k); byRisk[k] = { n: xs.length, acc: acc(xs) }; });
  const group = <T extends string>(f: (r: Rec) => T) => { const m = new Map<T, Rec[]>(); done.forEach((r) => m.set(f(r), [...(m.get(f(r)) ?? []), r])); return m; };
  const byMarket = [...group((r) => r.market).entries()].map(([market, xs]) => ({ market, n: xs.length, acc: acc(xs)! })).sort((a, b) => b.n - a.n);
  const byDay = [...group((r) => r.date.slice(0, 10)).entries()].map(([day, xs]) => ({ day, n: xs.length, acc: acc(xs)! })).sort((a, b) => a.day.localeCompare(b.day));
  const edges = [0.2, 0.4, 0.5, 0.6, 0.7, 0.8, 1.01];
  const calibration = edges.slice(0, -1).map((lo, i) => {
    const xs = done.filter((r) => r.prob >= lo && r.prob < edges[i + 1]);
    return { bucket: `${Math.round(lo * 100)}-${Math.min(100, Math.round(edges[i + 1] * 100))}%`, n: xs.length, predicted: xs.length ? xs.reduce((a, r) => a + r.prob, 0) / xs.length : 0, actual: xs.length ? acc(xs)! : 0 };
  }).filter((b) => b.n > 0);
  const n = done.length;
  return {
    total: n, correct: done.filter((r) => r.result === 'W').length, accuracy: acc(done),
    brier: n ? done.reduce((a, r) => a + (r.prob - win(r)) ** 2, 0) / n : null,
    logLoss: n ? done.reduce((a, r) => a - Math.log(Math.min(0.999, Math.max(0.001, win(r) ? r.prob : 1 - r.prob))), 0) / n : null,
    byRisk, byMarket, byDay, calibration,
  };
}
