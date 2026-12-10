import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Modal, Platform, Pressable, RefreshControl, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { COMPETITIONS } from './src/data/competitions';
import { loadCompetition, loadLive } from './src/data/api';
import { demoData } from './src/data/demo';
import { loadSettings, saveSettings, Settings } from './src/data/storage';
import { fitLeague } from './src/engine/model';
import { predictLive } from './src/engine/live';
import { predict } from './src/engine/predict';
import { Fixture, LiveMatch, Match, Pick, Prediction, Risk } from './src/engine/types';
import MatchScreen from './src/ui/MatchScreen';
import { Accordion, Card, Label, Pill, ProbBar, T, tierRisk } from './src/ui/parts';
import { pct, riskColor, riskLabel, useTheme } from './src/ui/theme';

const TOP = Platform.OS === 'ios' ? 56 : (StatusBar.currentHeight ?? 24) + 8;
const BOTTOM = Platform.OS === 'ios' ? 24 : 28;
type Tab = 'matches' | 'live' | 'picks' | 'settings';

const dayLabel = (iso: string) => {
  const d = new Date(iso), now = new Date();
  const k = (x: Date) => x.getFullYear() * 400 + x.getMonth() * 32 + x.getDate();
  const diff = k(d) - k(now);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
};

export default function App() {
  const t = useTheme();
  const [settings, setSettings] = useState<Settings>({ token: '', comp: 'PL' });
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('matches');
  const [data, setData] = useState<{ matches: Match[]; fixtures: Fixture[]; stale?: boolean } | null>(null);
  const [live, setLive] = useState<LiveMatch[]>([]);
  const [liveAt, setLiveAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [sel, setSel] = useState<Fixture | null>(null);
  const [picker, setPicker] = useState(false);

  const demo = !settings.token;
  const comp = demo ? 'DEMO' : settings.comp;
  const compName = demo ? 'Demo league' : COMPETITIONS.find((c) => c.code === settings.comp)?.name ?? settings.comp;

  const fetchLive = useCallback(async () => {
    try {
      if (demo) { setLive(demoData().live); setLiveAt(new Date()); return; }
      setLive(await loadLive(settings.comp, settings.token)); setLiveAt(new Date());
    } catch { /* keep last live list */ }
  }, [demo, settings.comp, settings.token]);

  const load = useCallback(async (force = false) => {
    setLoading(true); setErr('');
    try {
      if (demo) setData(demoData());
      else setData(await loadCompetition(settings.comp, settings.token, force));
    } catch (e: any) { setErr(e?.message ?? 'Could not load data'); setData(null); }
    setLoading(false);
    fetchLive();
  }, [demo, settings.comp, settings.token, fetchLive]);

  useEffect(() => { loadSettings().then((x) => { setSettings(x); setReady(true); }); }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  // refresh live scores every minute while the Live tab is open
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (timer.current) clearInterval(timer.current);
    if (tab === 'live' && ready) { fetchLive(); timer.current = setInterval(fetchLive, 60000); }
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [tab, ready, fetchLive]);

  const league = useMemo(() => (data ? fitLeague(data.matches) : null), [data]);
  const upcoming = useMemo(() => (data ? [...data.fixtures].sort((a, b) => +new Date(a.date) - +new Date(b.date)).slice(0, 40) : []), [data]);
  const preds = useMemo(() => (league ? upcoming.map((f) => ({ f, p: predict(league, f.home, f.away) })) : []), [league, upcoming]);

  const rows = useMemo(() => {
    const out: ({ h: string } | { f: Fixture; p: Prediction })[] = [];
    let last = '';
    preds.forEach((x) => { const d = dayLabel(x.f.date); if (d !== last) { out.push({ h: d }); last = d; } out.push(x); });
    return out;
  }, [preds]);

  const update = (patch: Partial<Settings>) => { const n = { ...settings, ...patch }; setSettings(n); saveSettings(n); };
  const go = (k: Tab) => { setSel(null); setTab(k); };

  if (!ready) return <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center' }}><ActivityIndicator color={t.accent} /></View>;

  const topPicks = (risk: Risk, n: number) => {
    const out: { f: Fixture; pick: Pick }[] = [];
    preds.forEach(({ f, p }) => { const pick = p.picks.find((x) => x.risk === risk && p.confidence >= 25 && x.market !== 'Correct score'); if (pick) out.push({ f, pick }); });
    return out.sort((a, b) => b.pick.prob - a.pick.prob).slice(0, n);
  };

  const recent = data ? [...data.matches].sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, 8) : [];

  const body = () => {
    if (tab === 'settings') return (
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Card>
          <Text style={[T.h2, { color: t.text }]}>Real data</Text>
          <Text style={{ color: t.dim, marginVertical: 8 }}>
            {demo ? 'You are seeing simulated demo data. Add a free football-data.org token to get real fixtures, results and live scores for the top leagues.' : 'Token saved. Real data is on.'}
          </Text>
          <TextInput value={settings.token} onChangeText={(v) => update({ token: v.trim() })} placeholder="Paste your token" placeholderTextColor={t.dim} autoCapitalize="none" autoCorrect={false}
            style={{ color: t.text, backgroundColor: t.soft, borderRadius: 10, padding: 12 }} />
          <Pressable onPress={() => Linking.openURL('https://www.football-data.org/client/register')} style={{ marginTop: 14 }}>
            <Text style={{ color: t.accent, fontWeight: '700' }}>Get a free token ›</Text>
          </Pressable>
        </Card>
        <Accordion title="How predictions work">
          <Text style={{ color: t.dim }}>Each team gets attack and defence ratings from this and last season's results, with recent games counting more. A Poisson model turns those into expected goals and then into probabilities for the result, both teams to score, over/under lines and scorelines. Risk: Low 70%+, Medium 50–70%, High under 50%. Fair odds are 1 divided by the probability.</Text>
          <Text style={{ color: t.dim, marginTop: 8 }}>Live estimates use the same model on the time left and the current score. They ignore red cards. The free plan can show scores a few minutes late.</Text>
        </Accordion>
        <Text style={{ color: t.dim, fontSize: 12, textAlign: 'center' }}>Estimates, not guarantees. For information and entertainment only.</Text>
      </ScrollView>
    );
    if (loading && !data) return <ActivityIndicator color={t.accent} style={{ marginTop: 40 }} />;
    if (err) return <Card style={{ margin: 16 }}><Text style={{ color: t.high, fontWeight: '700' }}>{err}</Text><Text style={{ color: t.dim, marginTop: 6 }}>Check your token in Settings and your connection, then pull down to retry.</Text></Card>;

    const refresh = <RefreshControl refreshing={loading} onRefresh={() => load(true)} tintColor={t.accent} />;

    if (tab === 'matches') return (
      <FlatList data={rows} keyExtractor={(x, i) => ('f' in x ? x.f.id : 'h' + i)} contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={refresh}
        ListHeaderComponent={data?.stale ? <Text style={{ color: t.medium, marginBottom: 8 }}>Offline: showing saved data</Text> : undefined}
        ListEmptyComponent={<Text style={{ color: t.dim }}>No upcoming matches in this competition right now.</Text>}
        renderItem={({ item }) => {
          if ('h' in item) return <Text style={{ color: t.dim, fontWeight: '700', fontSize: 13, marginTop: 8, marginBottom: 8 }}>{item.h}</Text>;
          const { f, p } = item;
          const fav = p.p1 >= p.p2 ? { n: f.home, v: p.p1 } : { n: f.away, v: p.p2 };
          return (
            <Card onPress={() => setSel(f)} style={{ paddingVertical: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ color: t.dim, width: 52, fontSize: 14 }}>{new Date(f.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>{f.home}</Text>
                  <Text numberOfLines={1} style={{ color: t.text, fontSize: 16, fontWeight: '700', marginTop: 2 }}>{f.away}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
                  <Text style={{ color: t.accent, fontSize: 20, fontWeight: '800' }}>{pct(fav.v)}</Text>
                  <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12, maxWidth: 96 }}>{fav.n}</Text>
                </View>
              </View>
            </Card>
          );
        }} />
    );

    if (tab === 'live') return (
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={refresh}>
        <Text style={{ color: t.dim, fontSize: 12, marginBottom: 12 }}>
          {liveAt ? `Updated ${liveAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · refreshes every minute` : 'Loading…'}{demo ? ' · demo' : ' · free plan scores can lag a few minutes'}
        </Text>
        {live.length === 0 && <Card><Text style={{ color: t.text, fontWeight: '700' }}>No live matches right now</Text><Text style={{ color: t.dim, marginTop: 4 }}>Live scores and updated predictions show here during matches.</Text></Card>}
        {league && live.map((m) => {
          const lp = predictLive(league, m.home, m.away, m.hg, m.ag, m.minute);
          return (
            <Card key={m.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <Pill text={m.status === 'PAUSED' ? 'Half time' : `LIVE ${m.minute}'`} color={t.live} />
                <Text style={{ color: t.dim, fontSize: 12 }}>final score likely {lp.mostLikelyFinal}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
                <Text numberOfLines={1} style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '700' }}>{m.home}</Text>
                <Text style={{ color: t.text, fontSize: 28, fontWeight: '800', marginHorizontal: 10 }}>{m.hg} – {m.ag}</Text>
                <Text numberOfLines={1} style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '700', textAlign: 'right' }}>{m.away}</Text>
              </View>
              <ProbBar p1={lp.p1} pX={lp.pX} p2={lp.p2} home={m.home} away={m.away} />
              <View style={{ flexDirection: 'row', marginTop: 12 }}>
                <Text style={{ color: t.dim, flex: 1 }}>Both score <Text style={{ color: t.text, fontWeight: '700' }}>{pct(lp.bttsYes)}</Text></Text>
                <Text style={{ color: t.dim }}>Over 2.5 <Text style={{ color: t.text, fontWeight: '700' }}>{pct(lp.over['2.5'])}</Text></Text>
              </View>
            </Card>
          );
        })}
        {recent.length > 0 && (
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

    return (
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} refreshControl={refresh}>
        {tierRisk.map((r) => {
          const list = topPicks(r, 5);
          return (
            <View key={r} style={{ marginBottom: 12 }}>
              <Text style={{ color: riskColor(t, r), fontWeight: '800', fontSize: 16, marginBottom: 8 }}>{riskLabel(r)}</Text>
              {list.length ? list.map(({ f, pick }) => (
                <Card key={f.id + pick.selection} onPress={() => setSel(f)} style={{ paddingVertical: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: t.dim, fontSize: 13 }} numberOfLines={1}>{f.home} vs {f.away}</Text>
                      <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', marginTop: 2 }}>{pick.selection}</Text>
                      <Text style={{ color: t.dim, fontSize: 12 }}>{pick.market} · fair odds {pick.fairOdds.toFixed(2)}</Text>
                    </View>
                    <Text style={{ color: riskColor(t, r), fontSize: 22, fontWeight: '800' }}>{pct(pick.prob)}</Text>
                  </View>
                </Card>
              )) : <Text style={{ color: t.dim }}>Nothing qualifies right now.</Text>}
            </View>
          );
        })}
      </ScrollView>
    );
  };

  const tabs: { k: Tab; label: string }[] = [{ k: 'matches', label: 'Matches' }, { k: 'live', label: 'Live' }, { k: 'picks', label: 'Picks' }, { k: 'settings', label: 'Settings' }];

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: TOP }}>
      <StatusBar barStyle={t.dark ? 'light-content' : 'dark-content'} />
      {sel && league ? (
        <MatchScreen league={league} home={sel.home} away={sel.away} date={sel.date} onBack={() => setSel(null)} />
      ) : (
        <>
          <View style={{ paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[T.title, { color: t.text }]}>{tab === 'settings' ? 'Settings' : tab === 'live' ? 'Live' : tab === 'picks' ? 'Top picks' : 'Matches'}</Text>
            {tab !== 'settings' && (
              <Pressable onPress={() => (demo ? go('settings') : setPicker(true))} style={{ backgroundColor: t.card, borderColor: t.line, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
                <Text style={{ color: t.text, fontWeight: '700' }}>{compName}{demo ? '' : '  ▾'}</Text>
              </Pressable>
            )}
          </View>
          {demo && tab !== 'settings' && (
            <Pressable onPress={() => go('settings')} style={{ marginHorizontal: 16, marginBottom: 8, backgroundColor: t.accentSoft, borderRadius: 12, padding: 12 }}>
              <Text style={{ color: t.text, fontWeight: '700' }}>Demo data (simulated)</Text>
              <Text style={{ color: t.dim, marginTop: 2 }}>Tap to add a free token for real matches, leagues and live scores.</Text>
            </Pressable>
          )}
          <View style={{ flex: 1 }}>{body()}</View>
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
