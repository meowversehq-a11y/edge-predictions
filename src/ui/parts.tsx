import React from 'react';
import { Text, View, StyleSheet, Pressable } from 'react-native';
import { Pick, TeamProfile } from '../engine/types';
import { C, pct, riskColor, riskLabel } from './theme';

export const Card = ({ children, style }: { children: React.ReactNode; style?: object }) => <View style={[s.card, style]}>{children}</View>;
export const H = ({ children }: { children: React.ReactNode }) => <Text style={s.h}>{children}</Text>;

export function Bar({ parts }: { parts: { p: number; color: string; label: string }[] }) {
  return (
    <View>
      <View style={s.bar}>{parts.map((x, i) => <View key={i} style={{ flex: Math.max(x.p, 0.02), backgroundColor: x.color }} />)}</View>
      <View style={s.barLabels}>{parts.map((x, i) => <Text key={i} style={s.dim}>{x.label} {pct(x.p)}</Text>)}</View>
    </View>
  );
}

export function PickCard({ title, pick }: { title: string; pick: Pick | null }) {
  if (!pick) return null;
  const col = riskColor(pick.risk);
  return (
    <View style={[s.pick, { borderLeftColor: col }]}>
      <Text style={[s.tier, { color: col }]}>{title.toUpperCase()}  ·  {riskLabel(pick.risk)}</Text>
      <Text style={s.pickMain}>{pick.selection}</Text>
      <Text style={s.dim}>{pick.market}</Text>
      <View style={s.row}>
        <Text style={s.big}>{pct(pick.prob)}</Text>
        <Text style={s.dim}>  model probability  ·  fair odds {pick.fairOdds.toFixed(2)}</Text>
      </View>
    </View>
  );
}

export function FormChips({ form }: { form: string }) {
  return (
    <View style={s.row}>
      {form.split('').map((c, i) => (
        <View key={i} style={[s.chip, { backgroundColor: c === 'W' ? C.low : c === 'D' ? C.medium : C.high }]}>
          <Text style={s.chipT}>{c}</Text>
        </View>
      ))}
    </View>
  );
}

export function TeamCard({ p }: { p: TeamProfile }) {
  return (
    <Card>
      <Text style={s.team}>{p.team}</Text>
      <Text style={s.dim}>Last 5</Text><FormChips form={p.formLast5 || '-'} />
      <Text style={[s.dim, { marginTop: 8 }]}>Last 10: {p.formLast10 || '-'}  ({p.pointsLast10} pts)</Text>
      <View style={[s.row, { flexWrap: 'wrap', marginTop: 8 }]}>
        {[['Goals/g', p.gfPerGame], ['Conceded/g', p.gaPerGame], ['Home PPG', p.homePpg], ['Away PPG', p.awayPpg], ['Clean sheets', `${p.cleanSheetPct}%`], ['BTTS', `${p.bttsPct}%`], ['Over 2.5', `${p.over25Pct}%`]].map(([k, v]) => (
          <View key={String(k)} style={s.stat}><Text style={s.statV}>{String(v)}</Text><Text style={s.dim}>{k}</Text></View>
        ))}
      </View>
      {p.strengths.map((t, i) => <Text key={'s' + i} style={s.good}>+ {t}</Text>)}
      {p.weaknesses.map((t, i) => <Text key={'w' + i} style={s.bad}>- {t}</Text>)}
    </Card>
  );
}

export function Tabs({ items, value, onChange }: { items: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <View style={s.tabs}>
      {items.map((t) => (
        <Pressable key={t.key} style={s.tab} onPress={() => onChange(t.key)}>
          <Text style={[s.tabT, value === t.key && { color: C.accent }]}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.line },
  h: { color: C.text, fontSize: 16, fontWeight: '700', marginBottom: 8, marginTop: 4 },
  dim: { color: C.dim, fontSize: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  big: { color: C.text, fontSize: 22, fontWeight: '800' },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginVertical: 6 },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  pick: { backgroundColor: C.card2, borderRadius: 12, padding: 14, marginBottom: 10, borderLeftWidth: 4 },
  tier: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  pickMain: { color: C.text, fontSize: 18, fontWeight: '800', marginTop: 4 },
  chip: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginRight: 6, marginTop: 4 },
  chipT: { color: '#0B1220', fontWeight: '800', fontSize: 12 },
  team: { color: C.text, fontSize: 17, fontWeight: '800', marginBottom: 6 },
  stat: { width: '25%', marginBottom: 8 },
  statV: { color: C.text, fontWeight: '700', fontSize: 15 },
  good: { color: C.low, fontSize: 13, marginTop: 4 },
  bad: { color: C.high, fontSize: 13, marginTop: 4 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.card, paddingBottom: 18 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  tabT: { color: C.dim, fontWeight: '700', fontSize: 13 },
});
