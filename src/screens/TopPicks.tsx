import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { topRows, TopFilter, why } from '../engine/picks';
import { RISK_CONFIG } from '../engine/risk';
import { useApp } from '../state';
import { Card, Chip, Empty, Header, NONE, PredictionCard } from '../ui/kit';
import { pct, useTheme } from '../ui/theme';

export default function TopPicks() {
  const t = useTheme();
  const { upcoming, itemsOf, open, loading, reload } = useApp();
  const [scope, setScope] = useState<'today' | 'tomorrow' | '3days'>('today');
  const [f, setF] = useState<TopFilter>('all');
  const rows = useMemo(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const days = scope === 'today' ? [0, 1] : scope === 'tomorrow' ? [1, 2] : [0, 3];
    const lo = +start + days[0] * 86400000, hi = +start + days[1] * 86400000;
    return topRows(itemsOf(upcoming.filter((x) => +new Date(x.date) >= lo && +new Date(x.date) < hi)), f);
  }, [upcoming, itemsOf, scope, f]);

  return (
    <View style={{ flex: 1 }}>
      <Header title="⭐  Top Picks" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }} refreshControl={<RefreshControl refreshing={!!loading} onRefresh={() => reload(true)} tintColor={t.accent} />}>
        <View style={{ flexDirection: 'row', backgroundColor: t.card, borderRadius: 16, padding: 4, marginBottom: 12, borderWidth: 1, borderColor: t.line }}>
          {([['today', 'Today'], ['tomorrow', 'Tomorrow'], ['3days', 'Next 3 Days']] as const).map(([k, l]) => (
            <Pressable key={k} onPress={() => setScope(k)} style={{ flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: scope === k ? t.accent : 'transparent' }}>
              <Text style={{ color: scope === k ? t.on : t.text, fontWeight: '800' }}>{l}</Text>
            </Pressable>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {([['all', 'All'], ['low', 'Low risk'], ['medium', 'Medium risk'], ['goals', 'Goals'], ['result', 'Match result']] as [TopFilter, string][]).map(([k, l]) => <Chip key={k} label={l} on={f === k} onPress={() => setF(k)} />)}
        </ScrollView>
        {rows.length === 0 && <Empty text={NONE} />}
        {rows.map((r) => (
          <PredictionCard key={r.f.id + r.pick.selection} row={r} onPress={() => open({ name: 'match', f: r.f })}
            why={`Why this is a Top Pick: ${pct(r.pick.prob)} probability, ${r.p.confidenceLabel.toLowerCase()} data confidence, selection score ${r.score.toFixed(2)}. ${why(r.pick, r.p)[1]}`} />
        ))}
        <Card style={{ marginTop: 8 }}>
          <Text style={{ color: t.medium, fontWeight: '800', fontSize: 16 }}>💡 Why Top Picks?</Text>
          <Text style={{ color: t.dim, marginTop: 6 }}>Ranked by probability × data confidence × market reliability, one pick per match. A pick needs at least {pct(RISK_CONFIG.topMinProb)} probability and {RISK_CONFIG.topMinConf}% data confidence, so the list can be short. Nothing is forced to fill it.</Text>
        </Card>
      </ScrollView>
    </View>
  );
}
