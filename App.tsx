import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Platform, Pressable, RefreshControl, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { COMPETITIONS } from './src/data/competitions';
import { loadCompetition } from './src/data/api';
import { demoData } from './src/data/demo';
import { loadSettings, saveSettings, Settings } from './src/data/storage';
import { fitLeague } from './src/engine/model';
import { predict } from './src/engine/predict';
import { Fixture, Match, Pick, Prediction, Risk } from './src/engine/types';
import MatchScreen from './src/ui/MatchScreen';
import { Bar, Card, H, Tabs, s } from './src/ui/parts';
import { C, pct, riskColor, riskLabel } from './src/ui/theme';

const TOP = Platform.OS === 'ios' ? 56 : (StatusBar.currentHeight ?? 24) + 8;

export default function App() {
  const [settings, setSettings] = useState<Settings>({ token: '', comp: 'PL' });
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState('fixtures');
  const [data, setData] = useState<{ matches: Match[]; fixtures: Fixture[]; stale?: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [sel, setSel] = useState<Fixture | null>(null);

  const demo = !settings.token || settings.comp === 'DEMO';

  const load = useCallback(async (force = false) => {
    setLoading(true); setErr('');
    try {
      if (demo) setData(demoData());
      else setData(await loadCompetition(settings.comp, settings.token, force));
    } catch (e: any) { setErr(e?.message ?? 'Could not load data'); setData(null); }
    setLoading(false);
  }, [demo, settings.comp, settings.token]);

  useEffect(() => { loadSettings().then((x) => { setSettings(x); setReady(true); }); }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  const league = useMemo(() => (data ? fitLeague(data.matches) : null), [data]);
  const upcoming = useMemo(() => (data ? [...data.fixtures].sort((a, b) => +new Date(a.date) - +new Date(b.date)).slice(0, 40) : []), [data]);
  const preds = useMemo(() => (league ? upcoming.map((f) => ({ f, p: predict(league, f.home, f.away) })) : []), [league, upcoming]);

  const update = (patch: Partial<Settings>) => { const n = { ...settings, ...patch }; setSettings(n); saveSettings(n); };

  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center' }}><ActivityIndicator color={C.accent} /></View>;
  if (sel && league) return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: TOP }}>
      <StatusBar barStyle="light-content" />
      <MatchScreen league={league} home={sel.home} away={sel.away} date={sel.date} onBack={() => setSel(null)} />
    </View>
  );

  const comps = [...COMPETITIONS.map((c) => ({ code: c.code as string, name: c.name })), { code: 'DEMO', name: 'Demo' }];
  const topPicks = (risk: Risk, n: number) => {
    const rows: { f: Fixture; pick: Pick; p: Prediction }[] = [];
    preds.forEach(({ f, p }) => { const pick = p.picks.find((x) => x.risk === risk && p.confidence >= 25 && x.market !== 'Correct score') ?? null; if (pick) rows.push({ f, pick, p }); });
    return rows.sort((a, b) => b.pick.prob - a.pick.prob).slice(0, n);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: TOP }}>
      <StatusBar barStyle="light-content" />
      <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
        <Text style={{ color: C.text, fontSize: 26, fontWeight: '900' }}>Edge<Text style={{ color: C.accent }}>.</Text></Text>
        <Text style={s.dim}>Football match predictions{demo ? '  ·  DEMO DATA (simulated)' : ''}</Text>
      </View>

      {tab !== 'settings' && (
        <View style={{ height: 44 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12 }}>
            {comps.map((c) => (
              <Pressable key={c.code} onPress={() => update({ comp: c.code })}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, marginRight: 8, backgroundColor: settings.comp === c.code ? C.accent : C.card, borderWidth: 1, borderColor: C.line }}>
                <Text style={{ color: settings.comp === c.code ? '#0B1220' : C.text, fontWeight: '700' }}>{c.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={{ flex: 1 }}>
        {tab === 'settings' ? (
          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <Card>
              <H>football-data.org API token</H>
              <Text style={[s.dim, { marginBottom: 8 }]}>Free account: Premier League, La Liga, Bundesliga, Serie A, Ligue 1, Champions League, Eredivisie, Primeira Liga, Championship and more. Limit: 10 requests/minute. Without a token the app shows simulated demo data.</Text>
              <TextInput value={settings.token} onChangeText={(t) => update({ token: t.trim() })} placeholder="Paste your token" placeholderTextColor={C.dim} autoCapitalize="none" autoCorrect={false}
                style={{ color: C.text, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12 }} />
              <Pressable onPress={() => Linking.openURL('https://www.football-data.org/client/register')} style={{ marginTop: 12 }}>
                <Text style={{ color: C.accent, fontWeight: '700' }}>Get a free token ›</Text>
              </Pressable>
            </Card>
            <Card>
              <H>How predictions work</H>
              <Text style={s.dim}>Each team gets attack and defence ratings from this and last season's results, with recent games weighted more. Those give expected goals for both sides, and a Dixon-Coles Poisson model turns them into probabilities for the result, both teams to score, over/under lines and scorelines. Risk tiers: Low 70%+, Medium 50-70%, High under 50%. Fair odds are 1 divided by the probability.</Text>
              <Text style={[s.dim, { marginTop: 8 }]}>It does not know about injuries, suspensions or motivation unless you set the team news switches on a match. Predictions are estimates, not guarantees.</Text>
            </Card>
          </ScrollView>
        ) : loading && !data ? (
          <ActivityIndicator color={C.accent} style={{ marginTop: 40 }} />
        ) : err ? (
          <Card style={{ margin: 16 }}><Text style={{ color: C.high, fontWeight: '700' }}>{err}</Text></Card>
        ) : tab === 'fixtures' ? (
          <FlatList data={preds} keyExtractor={(x) => x.f.id} contentContainerStyle={{ padding: 16 }}
            refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(true)} tintColor={C.accent} />}
            ListHeaderComponent={data?.stale ? <Text style={{ color: C.medium, marginBottom: 8 }}>Offline: showing saved data</Text> : undefined}
            ListEmptyComponent={<Text style={s.dim}>No upcoming fixtures in this competition right now.</Text>}
            renderItem={({ item: { f, p } }) => (
              <Pressable onPress={() => setSel(f)}>
                <Card>
                  <Text style={s.dim}>{new Date(f.date).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
                  <Text style={{ color: C.text, fontSize: 17, fontWeight: '800', marginVertical: 4 }}>{f.home} vs {f.away}</Text>
                  <Bar parts={[{ p: p.p1, color: C.blue, label: '1' }, { p: p.pX, color: C.dim, label: 'X' }, { p: p.p2, color: C.accent, label: '2' }]} />
                  <Text style={s.dim}>xG {p.homeXg}-{p.awayXg}  ·  BTTS {pct(p.bttsYes)}  ·  Over 2.5 {pct(p.over['2.5'])}  ·  likely {p.mostLikely}</Text>
                  {p.safest && <Text style={{ color: riskColor(p.safest.risk), marginTop: 6, fontWeight: '700' }}>Safest: {p.safest.selection} ({pct(p.safest.prob)})</Text>}
                </Card>
              </Pressable>
            )} />
        ) : (
          <ScrollView contentContainerStyle={{ padding: 16 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(true)} tintColor={C.accent} />}>
            {(['LOW', 'MEDIUM', 'HIGH'] as Risk[]).map((r) => {
              const rows = topPicks(r, 6);
              return (
                <View key={r}>
                  <Text style={{ color: riskColor(r), fontWeight: '900', fontSize: 15, marginBottom: 8 }}>{riskLabel(r).toUpperCase()} PICKS</Text>
                  {rows.length ? rows.map(({ f, pick }) => (
                    <Pressable key={f.id + pick.selection} onPress={() => setSel(f)}>
                      <View style={[s.pick, { borderLeftColor: riskColor(r) }]}>
                        <Text style={s.dim}>{f.home} vs {f.away}</Text>
                        <Text style={s.pickMain}>{pick.selection}</Text>
                        <Text style={s.dim}>{pick.market}  ·  {pct(pick.prob)}  ·  fair odds {pick.fairOdds.toFixed(2)}</Text>
                      </View>
                    </Pressable>
                  )) : <Text style={[s.dim, { marginBottom: 12 }]}>Nothing qualifies right now.</Text>}
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
      <Tabs value={tab} onChange={setTab} items={[{ key: 'fixtures', label: 'Fixtures' }, { key: 'picks', label: 'Top picks' }, { key: 'settings', label: 'Settings' }]} />
    </View>
  );
}
