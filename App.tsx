import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Modal, Platform, Pressable, RefreshControl, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { COMPETITIONS } from './src/data/competitions';
import { loadCompetition, loadLive } from './src/data/api';
import { loadHistory, loadDay, loadLiveAF, loadPastDay, peekHistory, peekPastDay, getUsage } from './src/data/af';
import { addDays, PastRow, ymd } from './src/data/afParse';
import { demoData } from './src/data/demo';
import { loadSettings, saveSettings, Settings } from './src/data/storage';
import { fitLeague } from './src/engine/model';
import { predictLive } from './src/engine/live';
import { predict } from './src/engine/predict';
import { Item, rowsForRisk, topRows, TopFilter, why } from './src/engine/picks';
import { RISK_CONFIG } from './src/engine/risk';
import { Fixture, League, LiveMatch, Match } from './src/engine/types';
import MatchScreen from './src/ui/MatchScreen';
import { Logo, MatchRow, PredictionCard } from './src/ui/Cards';
import { Accordion, Card, Label, Pill, ProbBar, T, tierRisk } from './src/ui/parts';
import { pct, riskColor, riskLabel, useTheme } from './src/ui/theme';

const TOP = Platform.OS === 'ios' ? 56 : (StatusBar.currentHeight ?? 24) + 8;
const BOTTOM = Platform.OS === 'ios' ? 24 : 28;
type Tab = 'daily' | 'picks' | 'live' | 'settings';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Only used to decide which leagues to analyse first. Nothing is hidden: every league the API returns is listed.
const FIRST = [39, 140, 78, 135, 61, 2, 3, 848, 88, 94, 203, 253, 71, 128, 307];

const dayName = (i: number) => (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : addDays(new Date(), i).toLocaleDateString([], { weekday: 'short' }));

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, marginRight: 8, backgroundColor: on ? t.accent : t.card, borderWidth: 1, borderColor: on ? t.accent : t.line }}>
      <Text style={{ color: on ? '#fff' : t.text, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  const t = useTheme();
  const [settings, setSettings] = useState<Settings>({ token: '', comp: 'PL', afKey: '', budget: 12 });
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('daily');
  const [sel, setSel] = useState<Fixture | null>(null);
  const [picker, setPicker] = useState(false);
  const [err, setErr] = useState('');

  // football-data.org / demo mode
  const [data, setData] = useState<{ matches: Match[]; fixtures: Fixture[]; stale?: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  // API-Football mode
  const [dayFix, setDayFix] = useState<Record<string, Fixture[]>>({});
  const [afModels, setAfModels] = useState<Record<string, League>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [prog, setProg] = useState<{ done: number; total: number; days?: boolean } | null>(null);
  // screens
  const [dayIdx, setDayIdx] = useState(0);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'risk' | 'all'>('risk');
  const [showAll, setShowAll] = useState<Record<string, boolean>>({});
  const [scope, setScope] = useState<'today' | 'tomorrow' | '3days'>('today');
  const [topF, setTopF] = useState<TopFilter>('all');
  const [live, setLive] = useState<LiveMatch[]>([]);
  const [liveAt, setLiveAt] = useState<Date | null>(null);

  const mode: 'af' | 'fd' | 'demo' = settings.afKey ? 'af' : settings.token ? 'fd' : 'demo';
  const compName = mode === 'demo' ? 'Demo league' : COMPETITIONS.find((c) => c.code === settings.comp)?.name ?? settings.comp;
  const todayStr = ymd(new Date());

  const dayFixRef = useRef(dayFix); dayFixRef.current = dayFix;
  const modelsRef = useRef(afModels); modelsRef.current = afModels;
  const failedRef = useRef(failed); failedRef.current = failed;
  const allowance = useRef(0);
  const lastNet = useRef(0);
  const pastRef = useRef<Record<string, PastRow[]>>({});
  const limitedRef = useRef(false);
  limitedRef.current = limitedRef.current || !!settings.afLimited;
  const runId = useRef(0);

  // ---------- load: football-data.org / demo ----------
  const load = useCallback(async (force = false) => {
    if (mode === 'af') return;
    setLoading(true); setErr('');
    try { setData(mode === 'demo' ? demoData() : await loadCompetition(settings.comp, settings.token, force)); }
    catch (e: any) { setErr(e?.message ?? 'Could not load data'); setData(null); }
    setLoading(false);
  }, [mode, settings.comp, settings.token]);

  useEffect(() => { loadSettings().then((x) => { setSettings(x); setReady(true); }); }, []);
  useEffect(() => { if (ready) { setDayFix({}); setAfModels({}); setFailed({}); setErr(''); load(); } }, [ready, load, settings.afKey]);

  const fdLeague = useMemo(() => (data ? fitLeague(data.matches) : null), [data]);
  const models: Record<string, League> = useMemo(() => (mode === 'af' ? afModels : fdLeague ? { main: fdLeague } : {}), [mode, afModels, fdLeague]);

  // ---------- fixtures per day ----------
  const fixturesOn = useCallback((i: number): Fixture[] => {
    const ds = ymd(addDays(new Date(), i));
    if (mode === 'af') return dayFix[ds] ?? [];
    return (data?.fixtures ?? []).filter((f) => ymd(new Date(f.date)) === ds).map((f) => ({ ...f, leagueKey: 'main', league: compName }));
  }, [mode, dayFix, data, compName, todayStr]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeDays = tab === 'daily' ? [dayIdx] : tab === 'picks' ? (scope === 'today' ? [0] : scope === 'tomorrow' ? [1] : [0, 1, 2]) : [];
  const daysKey = activeDays.join(',') + '|' + todayStr;

  useEffect(() => {
    if (mode !== 'af' || !ready || !activeDays.length) return;
    let off = false;
    (async () => {
      for (const i of activeDays) {
        const ds = ymd(addDays(new Date(), i));
        if (dayFixRef.current[ds]) continue;
        try { const fx = await loadDay(settings.afKey, ds); if (off) return; setDayFix((p) => ({ ...p, [ds]: fx })); setErr(''); }
        catch (e: any) { if (!off) setErr(e?.message ?? 'Could not load fixtures'); }
      }
    })();
    return () => { off = true; };
  }, [mode, ready, daysKey, settings.afKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeFixtures = useMemo(() => activeDays.flatMap((i) => fixturesOn(i)), [daysKey, fixturesOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- analyse leagues (API-Football): cached ones are free, new ones are capped by the request budget ----------
  // Free-plan route: the plan blocks league/season history, so build results history from daily results (1 request per past day, all leagues at once).
  const HISTORY_DAYS = 60;
  const backfill = useCallback(async (fixtures: Fixture[], my: number) => {
    const rebuild = () => {
      const byLeague = new Map<number, Match[]>();
      Object.entries(pastRef.current).forEach(([ds, rows]) => rows.forEach((r, i) => {
        const a = byLeague.get(r[0]) ?? []; a.push({ id: `${ds}-${i}`, date: `${r[1]}T12:00:00Z`, home: r[2], away: r[3], hg: r[4], ag: r[5] }); byLeague.set(r[0], a);
      }));
      const next: Record<string, League> = {};
      fixtures.forEach((f) => { if (!f.leagueKey || next[f.leagueKey]) return; const ms = byLeague.get(Number(f.leagueKey.split('-')[0])); if (ms && ms.length >= 10) next[f.leagueKey] = fitLeague(ms); });
      setAfModels((m) => ({ ...m, ...next }));
    };
    let have = 0, fetched = 0;
    setProg({ done: 0, total: HISTORY_DAYS, days: true });
    for (let i = 1; i <= HISTORY_DAYS; i++) {
      if (my !== runId.current) return;
      const ds = ymd(addDays(new Date(), -i));
      let rows: PastRow[] | null = pastRef.current[ds] ?? (await peekPastDay(ds));
      if (!rows) {
        if (allowance.current <= 0) continue;
        allowance.current--;
        let tries = 0;
        for (;;) {
          const wait = 6500 - (Date.now() - lastNet.current);
          if (wait > 0) await sleep(wait);
          lastNet.current = Date.now();
          try { rows = await loadPastDay(settings.afKey, ds); break; }
          catch (e: any) {
            if (e?.kind === 'rate' && tries++ < 2) { await sleep(20000); continue; }
            if (e?.kind === 'daily' || e?.kind === 'plan') { setErr(e.kind === 'plan' ? `${e.message} Your free plan cannot read past results either, so worldwide analysis needs a paid plan. Clear the key in Settings to use football-data.org for the big leagues instead.` : e.message); rebuild(); setProg(null); return; }
            break;
          }
        }
        if (!rows) continue;
        if (my !== runId.current) return;
        if (++fetched % 6 === 0) rebuild();
      }
      pastRef.current[ds] = rows; have++;
      setProg({ done: have, total: HISTORY_DAYS, days: true });
    }
    rebuild();
    if (my === runId.current) setProg(null);
  }, [settings.afKey]);

  const analyse = useCallback(async (fixtures: Fixture[]) => {
    const my = ++runId.current;
    if (limitedRef.current) { await backfill(fixtures, my); return; }
    const counts = new Map<string, number>();
    fixtures.forEach((f) => { if (f.leagueKey && !modelsRef.current[f.leagueKey] && !failedRef.current[f.leagueKey]) counts.set(f.leagueKey, (counts.get(f.leagueKey) ?? 0) + 1); });
    const rank = (k: string) => { const i = FIRST.indexOf(Number(k.split('-')[0])); return i < 0 ? 999 : i; };
    const list = [...counts.keys()].sort((a, b) => rank(a) - rank(b) || counts.get(b)! - counts.get(a)!);
    if (!list.length) { setProg(null); return; }
    let done = 0;
    setProg({ done: 0, total: list.length });
    for (const lk of list) {
      if (my !== runId.current) return;
      const [id, season] = lk.split('-').map(Number);
      try {
        let matches = await peekHistory(id, season);
        if (!matches) {
          if (allowance.current <= 0) continue; // leave for "Analyse more"
          allowance.current--;
          let tries = 0;
          for (;;) {
            const wait = 6500 - (Date.now() - lastNet.current); // free plan: 10 requests per minute
            if (wait > 0) await sleep(wait);
            lastNet.current = Date.now();
            try { matches = (await loadHistory(settings.afKey, id, season)).matches; break; }
            catch (e: any) { if (e?.kind === 'rate' && tries++ < 2) { await sleep(20000); continue; } throw e; }
          }
          if (my !== runId.current) return;
        }
        setAfModels((m) => ({ ...m, [lk]: fitLeague(matches!) }));
      } catch (e: any) {
        if (e?.kind === 'daily') { setErr(e.message); break; }
        if (e?.kind === 'plan') { // stop at once: every further league would fail and waste a request
          setErr(''); limitedRef.current = true; update({ afLimited: true }); setProg(null);
          await backfill(fixtures, my); return;
        }
        setFailed((f) => ({ ...f, [lk]: e?.message ?? 'Unavailable' }));
      }
      done++; setProg({ done, total: list.length });
    }
    if (my === runId.current) setProg(null);
  }, [settings.afKey, backfill]);

  useEffect(() => { allowance.current = settings.budget; }, [daysKey, settings.afKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // re-run only when the set of leagues on screen changes, not every time one finishes
  const leaguesKey = [...new Set(activeFixtures.map((f) => f.leagueKey).filter(Boolean))].sort().join(',');
  useEffect(() => { if (mode === 'af' && leaguesKey && ready) analyse(activeFixtures); }, [mode, leaguesKey, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const analyseMore = () => { allowance.current += settings.budget; analyse(activeFixtures); };

  // ---------- predictions ----------
  const q = query.trim().toLowerCase();
  const matchesQuery = (f: Fixture) => !q || [f.home, f.away, f.league, f.country].some((x) => x?.toLowerCase().includes(q));
  const toItems = useCallback((fx: Fixture[]): Item[] => {
    const out: Item[] = [];
    for (const f of fx) {
      const m = models[f.leagueKey ?? 'main'];
      if (!m) continue;
      const p = predict(m, f.home, f.away);
      if (p.enoughData) out.push({ f, p });
    }
    return out;
  }, [models]);
  const dailyFx = useMemo(() => fixturesOn(dayIdx).filter(matchesQuery), [fixturesOn, dayIdx, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const dailyItems = useMemo(() => toItems(dailyFx), [toItems, dailyFx]);
  const pickItems = useMemo(() => toItems(tab === 'picks' ? activeFixtures : []), [toItems, activeFixtures, tab]);
  const picks = useMemo(() => topRows(pickItems, topF), [pickItems, topF]);
  const pendingCount = activeFixtures.filter((f) => f.leagueKey && !models[f.leagueKey] && !failed[f.leagueKey]).length;

  // ---------- live ----------
  const fetchLive = useCallback(async () => {
    try {
      if (mode === 'demo') setLive(demoData().live);
      else if (mode === 'af') setLive(await loadLiveAF(settings.afKey));
      else setLive(await loadLive(settings.comp, settings.token));
      setLiveAt(new Date());
    } catch (e: any) { if (mode === 'af') setErr(e?.message ?? ''); }
  }, [mode, settings.afKey, settings.comp, settings.token]);
  useEffect(() => {
    if (tab !== 'live' || !ready) return;
    fetchLive();
    if (mode === 'af') return; // each refresh costs 1 of your daily requests, so API-Football refreshes by pull-down only
    const id = setInterval(fetchLive, 60000);
    return () => clearInterval(id);
  }, [tab, ready, mode, fetchLive]);

  const update = (patch: Partial<Settings>) => { if ('afKey' in patch) limitedRef.current = false; const n = { ...settings, ...patch, ...('afKey' in patch ? { afLimited: false } : {}) }; setSettings(n); saveSettings(n); };
  const go = (k: Tab) => { setSel(null); setTab(k); };

  if (!ready) return <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center' }}><ActivityIndicator color={t.accent} /></View>;

  const refreshAll = () => {
    if (mode === 'af') { setDayFix({}); setErr(''); runId.current = 0; allowance.current = settings.budget; } else load(true);
  };
  const refresh = <RefreshControl refreshing={loading} onRefresh={refreshAll} tintColor={t.accent} />;
  const usage = getUsage();

  const ErrorBox = err ? (
    <Card style={{ borderColor: t.high }}><Text style={{ color: t.high, fontWeight: '700' }}>{err}</Text></Card>
  ) : null;

  const Progress = prog || pendingCount > 0 ? (
    <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentSoft }}>
      <Text style={{ color: t.text, fontWeight: '700' }}>{prog ? (prog.days ? `Building results history… ${prog.done} of ${prog.total} days` : `Analysing leagues… ${prog.done} of ${prog.total}`) : `${pendingCount} matches without enough history yet`}</Text>
      <Text style={{ color: t.dim, marginTop: 2, fontSize: 13 }}>
        {prog ? (prog.days ? 'Free plan: each past day uses 1 request and is saved for good. The more days, the better the predictions.' : 'Each new league uses 1 of your daily requests and takes a few seconds.') : settings.afLimited ? 'Each past day of results uses 1 request.' : 'Each league uses 1 request. Cached leagues are free.'}
        {usage?.remaining != null ? `  Requests left today: ${usage.remaining}.` : ''}
      </Text>
      {!prog && pendingCount > 0 && <Pressable onPress={analyseMore} style={{ marginTop: 8 }}><Text style={{ color: t.accent, fontWeight: '800' }}>Analyse more leagues ›</Text></Pressable>}
    </Card>
  ) : null;

  const onOpen = (f: Fixture) => {
    if (models[f.leagueKey ?? 'main']) setSel(f);
    else if (mode === 'af' && f.leagueKey && !failed[f.leagueKey]) { allowance.current += 1; analyse([f]); } // tap an unanalysed match to analyse its league
  };

  // ---------- screens ----------
  const dailyScreen = (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }} refreshControl={refresh} keyboardShouldPersistTaps="handled">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const d = addDays(new Date(), i), on = i === dayIdx;
          return (
            <Pressable key={i} onPress={() => setDayIdx(i)} style={{ width: 64, paddingVertical: 10, marginRight: 8, borderRadius: 14, alignItems: 'center', backgroundColor: on ? t.accent : t.card, borderWidth: 1, borderColor: on ? t.accent : t.line }}>
              <Text style={{ color: on ? '#fff' : t.dim, fontSize: 12, fontWeight: '700' }}>{dayName(i)}</Text>
              <Text style={{ color: on ? '#fff' : t.text, fontSize: 20, fontWeight: '800' }}>{d.getDate()}</Text>
              <Text style={{ color: on ? '#fff' : t.dim, fontSize: 11 }}>{d.toLocaleDateString([], { month: 'short' })}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ padding: 16, paddingBottom: 0 }}>
        <TextInput value={query} onChangeText={setQuery} placeholder="Search team, league or country" placeholderTextColor={t.dim}
          style={{ color: t.text, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 }} />
        <View style={{ flexDirection: 'row', marginBottom: 12 }}>
          <Chip label="Predictions" on={view === 'risk'} onPress={() => setView('risk')} />
          <Chip label={`All matches (${dailyFx.length})`} on={view === 'all'} onPress={() => setView('all')} />
        </View>
        {ErrorBox}
        {mode === 'af' && Progress}
        {mode !== 'af' && loading && !data && <ActivityIndicator color={t.accent} style={{ marginTop: 24 }} />}

        {view === 'risk' ? tierRisk.map((r) => {
          const rows = rowsForRisk(dailyItems, r);
          const open = showAll[r], shown = open ? rows : rows.slice(0, 5);
          return (
            <View key={r} style={{ marginBottom: 8 }}>
              <Text style={{ color: riskColor(t, r), fontWeight: '800', fontSize: 17, marginBottom: 8 }}>{riskLabel(r)} predictions</Text>
              {shown.length ? shown.map((row) => <PredictionCard key={row.f.id + row.pick.selection} row={row} onPress={() => onOpen(row.f)} />)
                : <Text style={{ color: t.dim, marginBottom: 12 }}>No sufficiently supported predictions available.</Text>}
              {rows.length > 5 && <Pressable onPress={() => setShowAll((s) => ({ ...s, [r]: !open }))} style={{ marginBottom: 12 }}><Text style={{ color: t.accent, fontWeight: '800' }}>{open ? 'Show fewer' : `Show all ${rows.length} ›`}</Text></Pressable>}
            </View>
          );
        }) : (
          <>
            {dailyFx.length === 0 && !prog && <Text style={{ color: t.dim }}>{mode === 'af' && !dayFix[ymd(addDays(new Date(), dayIdx))] && !err ? 'Loading fixtures…' : 'No matches found for this day.'}</Text>}
            {Object.entries(dailyFx.reduce<Record<string, Fixture[]>>((a, f) => { const k = [f.league ?? compName, f.country].filter(Boolean).join(' · '); (a[k] ||= []).push(f); return a; }, {})).map(([lg, list]) => (
              <View key={lg} style={{ marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 8 }}><Logo uri={list[0].leagueLogo} size={20} /><Text style={{ color: t.dim, fontWeight: '700', marginLeft: 8, flex: 1 }} numberOfLines={1}>{lg}</Text></View>
                {list.sort((a, b) => +new Date(a.date) - +new Date(b.date)).map((f) => {
                  const m = models[f.leagueKey ?? 'main'];
                  const p = m ? predict(m, f.home, f.away) : undefined;
                  const bad = f.leagueKey ? failed[f.leagueKey] : undefined;
                  return <MatchRow key={f.id} f={f} p={p?.enoughData ? p : undefined} note={bad ? 'Not on your plan' : m ? 'Too little data' : 'Not analysed'} onPress={() => onOpen(f)} />;
                })}
              </View>
            ))}
          </>
        )}
      </View>
    </ScrollView>
  );

  const picksScreen = (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={refresh}>
      <View style={{ flexDirection: 'row', marginBottom: 10 }}>
        <Chip label="Today" on={scope === 'today'} onPress={() => setScope('today')} />
        <Chip label="Tomorrow" on={scope === 'tomorrow'} onPress={() => setScope('tomorrow')} />
        <Chip label="Next 3 days" on={scope === '3days'} onPress={() => setScope('3days')} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        {([['all', 'All'], ['low', 'Low risk'], ['medium', 'Medium risk'], ['goals', 'Goals'], ['result', 'Match result']] as [TopFilter, string][]).map(([k, l]) => <Chip key={k} label={l} on={topF === k} onPress={() => setTopF(k)} />)}
      </ScrollView>
      {ErrorBox}
      {mode === 'af' && Progress}
      {picks.length === 0 && <Text style={{ color: t.dim }}>No sufficiently supported predictions available.</Text>}
      {picks.map((row) => (
        <PredictionCard key={row.f.id + row.pick.selection} row={row} onPress={() => onOpen(row.f)}
          why={`Why this is a Top Pick: ${pct(row.pick.prob)} probability with ${row.p.confidenceLabel.toLowerCase()} data confidence in a ${row.pick.market.toLowerCase()} market (score ${row.score.toFixed(2)}). ${why(row.pick, row.p)[1]}`} />
      ))}
      <Text style={{ color: t.dim, fontSize: 12, marginTop: 4 }}>Only picks with at least {pct(RISK_CONFIG.topMinProb)} probability and {RISK_CONFIG.topMinConf}% data confidence qualify. One pick per match, so related lines never double up.</Text>
    </ScrollView>
  );

  const recent = data ? [...data.matches].sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, 8) : [];
  const liveScreen = (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={false} onRefresh={fetchLive} tintColor={t.accent} />}>
      <Text style={{ color: t.dim, fontSize: 12, marginBottom: 12 }}>
        {liveAt ? `Updated ${liveAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Loading…'}
        {mode === 'af' ? ' · pull down to refresh (each refresh uses 1 request)' : mode === 'fd' ? ' · refreshes every minute; free plan scores can lag' : ' · demo'}
      </Text>
      {ErrorBox}
      {live.length === 0 && <Card><Text style={{ color: t.text, fontWeight: '700' }}>No live matches right now</Text></Card>}
      {live.map((m) => {
        const lg = models[m.leagueKey ?? 'main'];
        const lp = lg ? predictLive(lg, m.home, m.away, m.hg, m.ag, m.minute) : null;
        return (
          <Card key={m.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Pill text={m.status === 'PAUSED' ? 'Half time' : `LIVE ${m.minute}'`} color={t.live} />
              <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12, flex: 1, textAlign: 'right', marginLeft: 8 }}>{lp ? `final score likely ${lp.mostLikelyFinal}` : m.league ?? ''}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text numberOfLines={1} style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '700' }}>{m.home}</Text>
              <Text style={{ color: t.text, fontSize: 28, fontWeight: '800', marginHorizontal: 10 }}>{m.hg} – {m.ag}</Text>
              <Text numberOfLines={1} style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '700', textAlign: 'right' }}>{m.away}</Text>
            </View>
            {lp ? (
              <View style={{ marginTop: 14 }}>
                <ProbBar p1={lp.p1} pX={lp.pX} p2={lp.p2} home={m.home} away={m.away} />
                <View style={{ flexDirection: 'row', marginTop: 12 }}>
                  <Text style={{ color: t.dim, flex: 1 }}>Both score <Text style={{ color: t.text, fontWeight: '700' }}>{pct(lp.bttsYes)}</Text></Text>
                  <Text style={{ color: t.dim }}>Over 2.5 <Text style={{ color: t.text, fontWeight: '700' }}>{pct(lp.over['2.5'])}</Text></Text>
                </View>
              </View>
            ) : mode === 'af' ? <Text style={{ color: t.dim, fontSize: 12, marginTop: 8 }}>Open this league on the Daily tab to get live probabilities.</Text> : null}
          </Card>
        );
      })}
      {mode !== 'af' && recent.length > 0 && (
        <View style={{ marginTop: 8 }}>
          <Label>Recent results</Label>
          {recent.map((m) => (
            <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: t.line }}>
              <Text numberOfLines={1} style={{ flex: 1, color: t.text }}>{m.home}</Text>
              <Text style={{ color: t.text, fontWeight: '800', marginHorizontal: 10 }}>{m.hg} – {m.ag}</Text>
              <Text numberOfLines={1} style={{ flex: 1, color: t.text, textAlign: 'right' }}>{m.away}</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );

  const input = { color: t.text, backgroundColor: t.soft, borderRadius: 10, padding: 12 } as const;
  const settingsScreen = (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Card>
        <Text style={[T.h2, { color: t.text }]}>API-Football key (worldwide)</Text>
        <Text style={{ color: t.dim, marginVertical: 8 }}>
          Covers leagues from every continent with logos. The free plan allows 100 requests a day and limits which seasons you can read, so some current matches may not load. The key stays on this phone.
          {usage?.remaining != null ? `  Requests left today: ${usage.remaining}${usage.limit ? ` of ${usage.limit}` : ''}.` : ''}
        </Text>
        <TextInput value={settings.afKey} onChangeText={(v) => update({ afKey: v.trim() })} placeholder="Paste your API-Football key" placeholderTextColor={t.dim} autoCapitalize="none" autoCorrect={false} style={input} />
        <Pressable onPress={() => Linking.openURL('https://dashboard.api-football.com/register')} style={{ marginTop: 14 }}><Text style={{ color: t.accent, fontWeight: '700' }}>Get a free key ›</Text></Pressable>
        <Text style={{ color: t.text, marginTop: 16, fontWeight: '700' }}>New leagues analysed per refresh: {settings.budget}</Text>
        <View style={{ flexDirection: 'row', marginTop: 8 }}>
          {[5, 12, 25].map((n) => <Chip key={n} label={String(n)} on={settings.budget === n} onPress={() => update({ budget: n })} />)}
        </View>
        <Text style={{ color: t.dim, fontSize: 12, marginTop: 6 }}>Each new league costs 1 request. Already-cached leagues are free.</Text>
      </Card>
      <Card>
        <Text style={[T.h2, { color: t.text }]}>football-data.org token</Text>
        <Text style={{ color: t.dim, marginVertical: 8 }}>Used when no API-Football key is set. Covers about 12 big competitions.</Text>
        <TextInput value={settings.token} onChangeText={(v) => update({ token: v.trim() })} placeholder="Paste your token" placeholderTextColor={t.dim} autoCapitalize="none" autoCorrect={false} style={input} />
        <Pressable onPress={() => Linking.openURL('https://www.football-data.org/client/register')} style={{ marginTop: 14 }}><Text style={{ color: t.accent, fontWeight: '700' }}>Get a free token ›</Text></Pressable>
      </Card>
      <Accordion title="How risk and Top Picks are decided">
        <Text style={{ color: t.dim }}>Low risk: probability {pct(RISK_CONFIG.lowProb)}+ and data confidence {RISK_CONFIG.lowConf}%+. Medium: probability {pct(RISK_CONFIG.midProb)}+ and confidence {RISK_CONFIG.midConf}%+. Everything else is High, and correct-score picks are always High.</Text>
        <Text style={{ color: t.dim, marginTop: 8 }}>Probability is the chance the outcome happens. Model confidence is how much match data backs the estimate. They are different: a 75% pick built from 6 matches is not low risk.</Text>
        <Text style={{ color: t.dim, marginTop: 8 }}>Top Picks are ranked by probability × data-confidence factor × market reliability, with one pick per match and a floor of {pct(RISK_CONFIG.topMinProb)} probability and {RISK_CONFIG.topMinConf}% confidence. If few picks qualify, you see few.</Text>
      </Accordion>
      <Accordion title="How predictions work">
        <Text style={{ color: t.dim }}>Each team gets attack and defence ratings from this and last season's results, with recent games counting more. A Poisson model turns those into expected goals, then into probabilities for the result, both teams to score, over/under lines and scorelines. A team needs at least {RISK_CONFIG.minSample} matches before it gets a prediction. Injuries, suspensions and line-ups are not used yet.</Text>
      </Accordion>
      <Text style={{ color: t.dim, fontSize: 12, textAlign: 'center' }}>Estimates, not guarantees. For information and entertainment only.</Text>
    </ScrollView>
  );

  const titles: Record<Tab, string> = { daily: 'Daily', picks: 'Top picks', live: 'Live', settings: 'Settings' };
  const tabs: { k: Tab; label: string }[] = [{ k: 'daily', label: 'Daily' }, { k: 'picks', label: 'Top picks' }, { k: 'live', label: 'Live' }, { k: 'settings', label: 'Settings' }];
  const selModel = sel ? models[sel.leagueKey ?? 'main'] : null;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: TOP }}>
      <StatusBar barStyle={t.dark ? 'light-content' : 'dark-content'} />
      {sel && selModel ? (
        <MatchScreen league={selModel} fixture={sel} onBack={() => setSel(null)} />
      ) : (
        <>
          <View style={{ paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[T.title, { color: t.text }]}>{titles[tab]}</Text>
            {tab !== 'settings' && mode === 'fd' && (
              <Pressable onPress={() => setPicker(true)} style={{ backgroundColor: t.card, borderColor: t.line, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
                <Text style={{ color: t.text, fontWeight: '700' }}>{compName}  ▾</Text>
              </Pressable>
            )}
            {tab !== 'settings' && mode === 'af' && <Pill text="Worldwide" color={t.accent} />}
          </View>
          {mode === 'demo' && tab !== 'settings' && (
            <Pressable onPress={() => go('settings')} style={{ marginHorizontal: 16, marginBottom: 8, backgroundColor: t.accentSoft, borderRadius: 12, padding: 12 }}>
              <Text style={{ color: t.text, fontWeight: '700' }}>Demo data (simulated)</Text>
              <Text style={{ color: t.dim, marginTop: 2 }}>Tap to add an API-Football key or football-data.org token for real matches.</Text>
            </Pressable>
          )}
          <View style={{ flex: 1 }}>{tab === 'daily' ? dailyScreen : tab === 'picks' ? picksScreen : tab === 'live' ? liveScreen : settingsScreen}</View>
        </>
      )}

      <View style={{ flexDirection: 'row', backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.line, paddingTop: 10, paddingBottom: BOTTOM }}>
        {tabs.map(({ k, label }) => {
          const on = tab === k && !sel;
          return (
            <Pressable key={k} onPress={() => go(k)} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ color: on ? t.accent : t.dim, fontWeight: on ? '800' : '600', fontSize: 14 }}>{label}{k === 'live' && live.length ? `  ${live.length}` : ''}</Text>
              <View style={{ height: 3, width: 22, borderRadius: 2, marginTop: 6, backgroundColor: on ? t.accent : 'transparent' }} />
            </Pressable>
          );
        })}
      </View>

      <Modal visible={picker} transparent animationType="fade" onRequestClose={() => setPicker(false)}>
        <Pressable onPress={() => setPicker(false)} style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: t.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: BOTTOM + 8, maxHeight: '75%' }}>
            <Text style={[T.h2, { color: t.text, marginBottom: 8 }]}>Choose competition</Text>
            <ScrollView>
              {COMPETITIONS.map((c) => (
                <Pressable key={c.code} onPress={() => { update({ comp: c.code }); setPicker(false); }} style={{ paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: t.line }}>
                  <Text style={{ color: t.text, fontSize: 16, fontWeight: settings.comp === c.code ? '800' : '500' }}>{c.name}</Text>
                  {settings.comp === c.code && <Text style={{ color: t.accent, fontWeight: '800' }}>✓</Text>}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}
