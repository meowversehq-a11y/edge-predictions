import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { CompetitionData, loadCompetition, loadLive } from './data/api';
import { demoData } from './data/demo';
import { loadSettings, saveSettings, Settings } from './data/storage';
import { clearHistory, loadHistory, record, Rec, saveHistory, settleAll } from './engine/history';
import { ManualInput } from './engine/manual';
import { fitLeague } from './engine/model';
import { Item } from './engine/picks';
import { predict } from './engine/predict';
import { Fixture, League, LiveMatch, Match, Prediction } from './engine/types';
import { ThemeProvider } from './ui/theme';

export type Tab = 'home' | 'daily' | 'picks' | 'leagues' | 'results';
export type Overlay =
  | { name: 'match'; f: Fixture; manual?: ManualInput }
  | { name: 'builder' } | { name: 'manual' } | { name: 'settings' } | { name: 'live' } | { name: 'league'; code: string };

type Ctx = {
  ready: boolean; settings: Settings; update: (p: Partial<Settings>) => void;
  mode: 'fd' | 'demo';
  comps: Record<string, CompetitionData>; models: Record<string, League>;
  upcoming: Fixture[]; preds: Map<string, Prediction>; itemsOf: (fx: Fixture[]) => Item[];
  loading: { done: number; total: number } | null; err: string; reload: (force?: boolean) => void; loadedAt: number | null;
  live: LiveMatch[]; liveAt: Date | null; liveErr: string; fetchLive: () => Promise<void>;
  recs: Rec[]; resetRecs: () => void; finished: Match[];
  tab: Tab; setTab: (t: Tab) => void; stack: Overlay[]; open: (o: Overlay) => void; back: () => void;
};
const C = createContext<Ctx>(null as any);
export const useApp = () => useContext(C);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>({ token: '', leagues: [], theme: 'dark', seenIntro: false });
  const [comps, setComps] = useState<Record<string, CompetitionData>>({});
  const [models, setModels] = useState<Record<string, League>>({});
  const [loading, setLoading] = useState<Ctx['loading']>(null);
  const [err, setErr] = useState('');
  const [live, setLive] = useState<LiveMatch[]>([]);
  const [liveAt, setLiveAt] = useState<Date | null>(null);
  const [liveErr, setLiveErr] = useState('');
  const [recs, setRecs] = useState<Rec[]>([]);
  const [tab, setTabState] = useState<Tab>('home');
  const [stack, setStack] = useState<Overlay[]>([]);
  const compsRef = useRef(comps); compsRef.current = comps;
  const busy = useRef(false);

  const mode: 'fd' | 'demo' = settings.token ? 'fd' : 'demo';

  useEffect(() => { Promise.all([loadSettings(), loadHistory()]).then(([s, h]) => { setSettings(s); setRecs(h); setReady(true); }); }, []);
  const update = useCallback((p: Partial<Settings>) => setSettings((s) => { const n = { ...s, ...p }; saveSettings(n); return n; }), []);

  const load = useCallback(async (force = false) => {
    if (busy.current) return;
    if (mode === 'demo') {
      const d = demoData();
      setComps({ DEMO: { matches: d.matches, fixtures: d.fixtures, stale: false, fetchedAt: Date.now() } });
      setModels({ DEMO: fitLeague(d.matches) });
      setErr('');
      return;
    }
    const codes = settings.leagues.filter((c) => force || !compsRef.current[c]);
    if (!codes.length) return;
    busy.current = true; setErr('');
    setLoading({ done: 0, total: codes.length });
    let n = 0;
    for (const code of codes) {
      try {
        const r = await loadCompetition(code, settings.token, force);
        setComps((c) => ({ ...c, [code]: r }));
        setModels((m) => ({ ...m, [code]: fitLeague(r.matches) }));
      } catch (e: any) {
        setErr(e?.message ?? 'Could not load data');
        if (/Invalid API token/.test(e?.message ?? '')) break;
      }
      setLoading({ done: ++n, total: codes.length });
    }
    setLoading(null); busy.current = false;
  }, [mode, settings.token, settings.leagues]);

  const leaguesKey = settings.leagues.join(',');
  useEffect(() => { if (ready) { if (mode === 'demo') { setComps({}); setModels({}); } load(false); } }, [ready, mode, settings.token, leaguesKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const upcoming = useMemo(() => {
    const lo = Date.now() - 3 * 3600000, hi = Date.now() + 14 * 86400000;
    return Object.entries(comps).filter(([k]) => mode === 'demo' ? k === 'DEMO' : settings.leagues.includes(k))
      .flatMap(([, c]) => c.fixtures).filter((f) => +new Date(f.date) >= lo && +new Date(f.date) <= hi)
      .sort((a, b) => +new Date(a.date) - +new Date(b.date));
  }, [comps, mode, leaguesKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const preds = useMemo(() => {
    const m = new Map<string, Prediction>();
    for (const f of upcoming) { const lg = models[f.leagueKey ?? '']; if (lg) m.set(f.id, predict(lg, f.home, f.away)); }
    return m;
  }, [upcoming, models]);

  const itemsOf = useCallback((fx: Fixture[]): Item[] => {
    const out: Item[] = [];
    for (const f of fx) { const p = preds.get(f.id); if (p?.enoughData) out.push({ f, p }); }
    return out;
  }, [preds]);

  const finished = useMemo(() => Object.values(comps).flatMap((c) => c.matches), [comps]);

  // Save predictions before kickoff, then score them once results arrive. Demo data is never saved.
  useEffect(() => {
    if (!ready || mode === 'demo' || !preds.size) return;
    setRecs((cur) => {
      const next = settleAll(record(cur, itemsOf(upcoming)), finished);
      if (next !== cur) saveHistory(next);
      return next;
    });
  }, [ready, mode, preds, finished]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchLive = useCallback(async () => {
    try {
      setLive(mode === 'demo' ? demoData().live : await loadLive(settings.token));
      setLiveAt(new Date()); setLiveErr('');
    } catch (e: any) { setLiveErr(e?.message ?? 'Live scores unavailable'); }
  }, [mode, settings.token]);
  useEffect(() => { if (ready) fetchLive(); }, [ready, fetchLive]);

  const setTab = useCallback((t: Tab) => { setStack([]); setTabState(t); }, []);
  const open = useCallback((o: Overlay) => setStack((s) => [...s, o]), []);
  const back = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length) { setStack((s) => s.slice(0, -1)); return true; }
      if (tab !== 'home') { setTabState('home'); return true; }
      return false;
    });
    return () => h.remove();
  }, [stack.length, tab]);

  const loadedAt = Object.values(comps).reduce<number | null>((a, c) => (a == null || c.fetchedAt < a ? c.fetchedAt : a), null);
  const value: Ctx = {
    ready, settings, update, mode, comps, models, upcoming, preds, itemsOf, loading, err,
    reload: (force = true) => load(force), loadedAt, live, liveAt, liveErr, fetchLive,
    recs, resetRecs: () => { clearHistory(); setRecs([]); }, finished, tab, setTab, stack, open, back,
  };
  return <ThemeProvider mode={settings.theme}><C.Provider value={value}>{children}</C.Provider></ThemeProvider>;
}
