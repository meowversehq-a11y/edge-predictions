import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { rowsForRisk } from '../engine/picks';
import { Fixture } from '../engine/types';
import { useApp } from '../state';
import { addDays, ymd } from '../util/dates';
import { Chip, Empty, Header, MatchRow, NONE, PredictionCard, RiskPanel, TIERS } from '../ui/kit';
import { useTheme } from '../ui/theme';

const dayName = (i: number) => (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : i === 2 ? 'Day 3' : `Day ${i + 1}`);

export default function Daily() {
  const t = useTheme();
  const { upcoming, preds, itemsOf, open, loading, reload, err } = useApp();
  const [day, setDay] = useState(0);
  const [view, setView] = useState<'risk' | 'all'>('risk');
  const [q, setQ] = useState('');
  const [more, setMore] = useState<Record<string, boolean>>({});
  const ds = ymd(addDays(new Date(), day));
  const fx = useMemo(() => {
    const s = q.trim().toLowerCase();
    return upcoming.filter((f) => ymd(new Date(f.date)) === ds && (!s || [f.home, f.away, f.league, f.country].some((x) => x?.toLowerCase().includes(s))));
  }, [upcoming, ds, q]);
  const items = useMemo(() => itemsOf(fx), [itemsOf, fx]);
  const groups = useMemo(() => fx.reduce<Record<string, Fixture[]>>((a, f) => { (a[f.league ?? 'Matches'] ||= []).push(f); return a; }, {}), [fx]);

  return (
    <View style={{ flex: 1 }}>
      <Header title="Daily Predictions" />
      <ScrollView contentContainerStyle={{ paddingBottom: 28 }} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={!!loading} onRefresh={() => reload(true)} tintColor={t.accent} />}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 4 }}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const d = addDays(new Date(), i), on = i === day;
            return (
              <Pressable key={i} onPress={() => setDay(i)} style={{ width: 70, paddingVertical: 10, marginRight: 8, borderRadius: 16, alignItems: 'center', backgroundColor: on ? t.accent : t.card, borderWidth: 1, borderColor: on ? t.accent : t.line }}>
                <Text style={{ color: on ? t.on : t.text, fontSize: 13, fontWeight: '800' }}>{dayName(i)}</Text>
                <Text style={{ color: on ? t.on : t.dim, fontSize: 12, marginTop: 2 }}>{d.toLocaleDateString([], { month: 'short', day: 'numeric' })}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ padding: 16 }}>
          <TextInput value={q} onChangeText={setQ} placeholder="Search team, league or country" placeholderTextColor={t.dim} style={{ color: t.text, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 }} />
          <View style={{ flexDirection: 'row', marginBottom: 14 }}>
            <Chip label="Predictions" on={view === 'risk'} onPress={() => setView('risk')} />
            <Chip label={`All matches (${fx.length})`} on={view === 'all'} onPress={() => setView('all')} />
          </View>
          {!!err && <Text style={{ color: t.high, marginBottom: 10 }}>{err}</Text>}
          {loading && <Text style={{ color: t.dim, marginBottom: 10 }}>Loading leagues… {loading.done} of {loading.total}</Text>}
          {view === 'risk' ? (
            <>
              {TIERS.map((r) => {
                const rows = rowsForRisk(items, r), shown = more[r] ? rows : rows.slice(0, 5);
                return (
                  <RiskPanel key={r} risk={r} count={rows.length}>
                    {shown.length ? shown.map((row) => <PredictionCard key={row.f.id + row.pick.selection} row={row} onPress={() => open({ name: 'match', f: row.f })} />) : <Empty text={NONE} />}
                    {rows.length > 5 && <Pressable onPress={() => setMore((m) => ({ ...m, [r]: !m[r] }))}><Text style={{ color: t.accent, fontWeight: '800', textAlign: 'center', paddingVertical: 6 }}>{more[r] ? 'Show fewer' : `Show all ${rows.length} ›`}</Text></Pressable>}
                  </RiskPanel>
                );
              })}
              <Text style={{ color: t.dim, textAlign: 'center', fontSize: 12 }}>Risk level indicates uncertainty, not a guarantee.</Text>
            </>
          ) : (
            <>
              {fx.length === 0 && <Empty text="No matches found for this day." />}
              {Object.entries(groups).map(([lg, list]) => (
                <View key={lg} style={{ marginBottom: 8 }}>
                  <Text style={{ color: t.dim, fontWeight: '800', marginVertical: 8 }}>{lg}</Text>
                  {list.map((f) => <MatchRow key={f.id} f={f} p={preds.get(f.id)?.enoughData ? preds.get(f.id) : undefined} onPress={() => open({ name: 'match', f })} />)}
                </View>
              ))}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
