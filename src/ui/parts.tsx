import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Pick, Risk, TeamProfile } from '../engine/types';
import { pct, riskColor, riskLabel, Theme, useTheme } from './theme';

export const T = {
  title: { fontSize: 26, fontWeight: '800' as const },
  h2: { fontSize: 17, fontWeight: '700' as const },
  body: { fontSize: 15 },
  small: { fontSize: 13 },
};

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: object; onPress?: () => void }) {
  const t = useTheme();
  const base = { backgroundColor: t.card, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: t.line };
  return onPress ? <Pressable onPress={onPress} style={[base, style]}>{children}</Pressable> : <View style={[base, style]}>{children}</View>;
}

export function Label({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={{ color: t.dim, fontSize: 12, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase', marginBottom: 8 }}>{children}</Text>;
}

export function ProbBar({ p1, pX, p2, home, away }: { p1: number; pX: number; p2: number; home: string; away: string }) {
  const t = useTheme();
  const cell = (label: string, p: number, color: string, align: 'flex-start' | 'center' | 'flex-end') => (
    <View style={{ flex: 1, alignItems: align }}>
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>{pct(p)}</Text>
      <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12 }}>{label}</Text>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, marginTop: 4 }} />
    </View>
  );
  return (
    <View>
      <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginBottom: 12, backgroundColor: t.soft }}>
        <View style={{ flex: Math.max(p1, 0.02), backgroundColor: t.blue }} />
        <View style={{ flex: Math.max(pX, 0.02), backgroundColor: t.line }} />
        <View style={{ flex: Math.max(p2, 0.02), backgroundColor: t.accent }} />
      </View>
      <View style={{ flexDirection: 'row' }}>{cell(home, p1, t.blue, 'flex-start')}{cell('Draw', pX, t.line, 'center')}{cell(away, p2, t.accent, 'flex-end')}</View>
    </View>
  );
}

export function Pill({ text, color }: { text: string; color: string }) {
  return (
    <View style={{ backgroundColor: color + '22', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}>
      <Text style={{ color, fontSize: 12, fontWeight: '700' }}>{text}</Text>
    </View>
  );
}

export function PickCard({ title, pick }: { title: string; pick: Pick | null }) {
  const t = useTheme();
  if (!pick) return null;
  const col = riskColor(t, pick.risk);
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pill text={`${title} · ${riskLabel(pick.risk)}`} color={col} />
        <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>{pct(pick.prob)}</Text>
      </View>
      <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginTop: 10 }}>{pick.selection}</Text>
      <Text style={{ color: t.dim, fontSize: 13, marginTop: 2 }}>{pick.market}  ·  fair odds {pick.fairOdds.toFixed(2)}</Text>
    </Card>
  );
}

export function Accordion({ title, children, open: initial = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(initial);
  return (
    <View style={{ backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: t.line, marginBottom: 12, overflow: 'hidden' }}>
      <Pressable onPress={() => setOpen(!open)} style={{ padding: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>{title}</Text>
        <Text style={{ color: t.dim, fontSize: 18 }}>{open ? '–' : '+'}</Text>
      </Pressable>
      {open && <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>{children}</View>}
    </View>
  );
}

export function KV({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ color: t.dim, fontSize: 14, flex: 1 }}>{k}</Text>
      <Text style={{ color: t.text, fontSize: 14, fontWeight: bold ? '800' : '600' }}>{v}</Text>
    </View>
  );
}

export function FormDots({ form }: { form: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row' }}>
      {form.split('').map((c, i) => (
        <View key={i} style={{ width: 24, height: 24, borderRadius: 12, marginRight: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: c === 'W' ? t.low : c === 'D' ? t.medium : t.high }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11 }}>{c}</Text>
        </View>
      ))}
    </View>
  );
}

export function TeamBlock({ p }: { p: TeamProfile }) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={{ color: t.text, fontSize: 16, fontWeight: '800', marginBottom: 8 }}>{p.team}</Text>
      <FormDots form={p.formLast5 || '-'} />
      <Text style={{ color: t.dim, fontSize: 13, marginTop: 6 }}>{p.gfPerGame} scored · {p.gaPerGame} conceded per game · home {p.homePpg} / away {p.awayPpg} pts</Text>
      {p.strengths.slice(0, 3).map((x, i) => <Text key={'s' + i} style={{ color: t.low, fontSize: 14, marginTop: 6 }}>+ {x}</Text>)}
      {p.weaknesses.slice(0, 3).map((x, i) => <Text key={'w' + i} style={{ color: t.high, fontSize: 14, marginTop: 6 }}>– {x}</Text>)}
    </View>
  );
}

export const tierRisk: Risk[] = ['LOW', 'MEDIUM', 'HIGH'];
export type { Theme };
