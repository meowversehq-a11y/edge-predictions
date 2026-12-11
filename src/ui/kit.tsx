import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, Text, View } from 'react-native';
import { Row, shortReason } from '../engine/picks';
import { Fixture, Pick, Prediction, Risk, TeamProfile } from '../engine/types';
import { pct, riskColor, riskLabel, Theme, useTheme } from './theme';

export const T = { title: { fontSize: 26, fontWeight: '800' as const }, h2: { fontSize: 17, fontWeight: '800' as const } };
export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const whenOf = (iso: string) => new Date(iso).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function Card({ children, style, onPress, accent }: { children: React.ReactNode; style?: object; onPress?: () => void; accent?: string }) {
  const t = useTheme();
  const base = {
    backgroundColor: t.card, borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: accent ? accent + '66' : t.line,
    ...(accent ? { shadowColor: accent, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 6 } : {}),
  };
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.85 }, style]}>{children}</Pressable> : <View style={[base, style]}>{children}</View>;
}

export function Label({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={{ color: t.dim, fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 8 }}>{children}</Text>;
}

export function Pill({ text, color, solid }: { text: string; color: string; solid?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: solid ? color : color + '26', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}>
      <Text style={{ color: solid ? t.on : color, fontSize: 12, fontWeight: '800' }}>{text}</Text>
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, marginRight: 8, backgroundColor: on ? t.accent : t.card, borderWidth: 1, borderColor: on ? t.accent : t.line }}>
      <Text style={{ color: on ? t.on : t.text, fontWeight: '800', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Stars({ conf }: { conf: number }) {
  const t = useTheme();
  const n = Math.max(1, Math.min(5, Math.round(conf / 20)));
  return <Text style={{ color: t.medium, fontSize: 14, letterSpacing: 1 }}>{'★'.repeat(n)}<Text style={{ color: t.line }}>{'★'.repeat(5 - n)}</Text></Text>;
}

const HUES = ['#4DA3FF', '#2EE59D', '#FFC53D', '#FF7A59', '#B07CFF', '#33D1E0', '#FF5D9E', '#8BD450'];
export function TeamBadge({ name, uri, size = 36 }: { name: string; uri?: string; size?: number }) {
  const t = useTheme();
  const [bad, setBad] = useState(false);
  if (uri && !bad) return <Image source={{ uri }} onError={() => setBad(true)} style={{ width: size, height: size }} resizeMode="contain" />;
  const words = name.replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean);
  const ini = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase();
  const hue = HUES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: hue + '2E', borderWidth: 1.5, borderColor: hue, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: t.text, fontWeight: '900', fontSize: size * 0.36 }}>{ini}</Text>
    </View>
  );
}

/** Bar that grows into place. */
export function AnimBar({ value, color, height = 10 }: { value: number; color: string; height?: number }) {
  const t = useTheme();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(a, { toValue: Math.max(0, Math.min(1, value)), duration: 700, useNativeDriver: false }).start(); }, [value, a]);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: t.soft, overflow: 'hidden' }}>
      <Animated.View style={{ height, borderRadius: height / 2, backgroundColor: color, width: a.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

/** The three result probabilities as labelled rows, like the match-details mock-up. */
export function ProbRows({ p1, pX, p2, home, away }: { p1: number; pX: number; p2: number; home: string; away: string }) {
  const t = useTheme();
  const best = Math.max(p1, pX, p2);
  const row = (label: string, p: number, color: string) => (
    <View key={label} style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text numberOfLines={1} style={{ color: t.text, fontWeight: p === best ? '800' : '500', flex: 1 }}>{label}</Text>
        <Text style={{ color: p === best ? color : t.dim, fontWeight: '800' }}>{pct(p)}</Text>
      </View>
      <AnimBar value={p} color={color} />
    </View>
  );
  return <View>{row(`${home} win`, p1, t.blue)}{row('Draw', pX, t.dim)}{row(`${away} win`, p2, t.accent)}</View>;
}

export function ProbBar({ p1, pX, p2, home, away }: { p1: number; pX: number; p2: number; home: string; away: string }) {
  const t = useTheme();
  const cell = (label: string, p: number, align: 'flex-start' | 'center' | 'flex-end') => (
    <View style={{ flex: 1, alignItems: align }}>
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>{pct(p)}</Text>
      <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12 }}>{label}</Text>
    </View>
  );
  return (
    <View>
      <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginBottom: 12, backgroundColor: t.soft }}>
        <View style={{ flex: Math.max(p1, 0.02), backgroundColor: t.blue }} />
        <View style={{ flex: Math.max(pX, 0.02), backgroundColor: t.line }} />
        <View style={{ flex: Math.max(p2, 0.02), backgroundColor: t.accent }} />
      </View>
      <View style={{ flexDirection: 'row' }}>{cell(home, p1, 'flex-start')}{cell('Draw', pX, 'center')}{cell(away, p2, 'flex-end')}</View>
    </View>
  );
}

export function Accordion({ title, children, open: initial = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(initial);
  return (
    <View style={{ backgroundColor: t.card, borderRadius: 18, borderWidth: 1, borderColor: t.line, marginBottom: 12, overflow: 'hidden' }}>
      <Pressable onPress={() => setOpen(!open)} style={{ padding: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>{title}</Text>
        <Text style={{ color: t.accent, fontSize: 20, fontWeight: '700' }}>{open ? '–' : '+'}</Text>
      </Pressable>
      {open && <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>{children}</View>}
    </View>
  );
}

export function KV({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 }}>
      <Text style={{ color: t.dim, fontSize: 14, flex: 1 }}>{k}</Text>
      <Text style={{ color: t.text, fontSize: 14, fontWeight: bold ? '800' : '600' }}>{v}</Text>
    </View>
  );
}

export function FormDots({ form }: { form: string }) {
  const t = useTheme();
  if (!form) return <Text style={{ color: t.dim }}>No form entered</Text>;
  return (
    <View style={{ flexDirection: 'row' }}>
      {form.split('').map((c, i) => (
        <View key={i} style={{ width: 26, height: 26, borderRadius: 13, marginRight: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: c === 'W' ? t.low : c === 'D' ? t.medium : t.high }}>
          <Text style={{ color: t.on, fontWeight: '900', fontSize: 12 }}>{c}</Text>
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
      <FormDots form={p.formLast5} />
      <Text style={{ color: t.dim, fontSize: 13, marginTop: 6 }}>{p.gfPerGame} scored · {p.gaPerGame} conceded per game{p.homePpg || p.awayPpg ? ` · home ${p.homePpg} / away ${p.awayPpg} pts` : ''}</Text>
      {p.strengths.slice(0, 3).map((x, i) => <Text key={'s' + i} style={{ color: t.low, fontSize: 14, marginTop: 6 }}>+ {x}</Text>)}
      {p.weaknesses.slice(0, 3).map((x, i) => <Text key={'w' + i} style={{ color: t.high, fontSize: 14, marginTop: 6 }}>– {x}</Text>)}
    </View>
  );
}

export const TIERS: Risk[] = ['LOW', 'MEDIUM', 'HIGH'];
const ICON: Record<Risk, string> = { LOW: '🛡️', MEDIUM: '⚠️', HIGH: '🔥' };

/** Tinted panel that groups predictions of one risk level. */
export function RiskPanel({ risk, count, children }: { risk: Risk; count: number; children: React.ReactNode }) {
  const t = useTheme();
  const c = riskColor(t, risk);
  return (
    <View style={{ backgroundColor: c + '14', borderColor: c + '55', borderWidth: 1, borderRadius: 22, padding: 12, marginBottom: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, paddingHorizontal: 4 }}>
        <Text style={{ fontSize: 22 }}>{ICON[risk]}</Text>
        <Text style={{ color: c, fontSize: 17, fontWeight: '900', marginLeft: 8, flex: 1 }}>{riskLabel(risk)} Predictions</Text>
        <Pill text={String(count)} color={c} />
      </View>
      {children}
    </View>
  );
}

export function PredictionCard({ row, onPress, why }: { row: Row; onPress: () => void; why?: string }) {
  const t = useTheme();
  const { f, p, pick } = row;
  const c = riskColor(t, pick.risk);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ backgroundColor: t.card, borderRadius: 16, marginBottom: 10, flexDirection: 'row', overflow: 'hidden', borderWidth: 1, borderColor: t.line, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ width: 5, backgroundColor: c }} />
      <View style={{ flex: 1, padding: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 52, height: 36 }}>
            <View style={{ position: 'absolute', left: 0 }}><TeamBadge name={f.home} uri={f.homeLogo} size={32} /></View>
            <View style={{ position: 'absolute', left: 20 }}><TeamBadge name={f.away} uri={f.awayLogo} size={32} /></View>
          </View>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text numberOfLines={1} style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{f.home} vs {f.away}</Text>
            <Text numberOfLines={1} style={{ color: c, fontWeight: '800', fontSize: 15, marginTop: 2 }}>{pick.selection}{pick.market === 'Total goals' ? ' Goals' : ''}</Text>
            <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12, marginTop: 1 }}>{pick.market} · fair odds {pick.fairOdds.toFixed(2)}</Text>
          </View>
          <View style={{ backgroundColor: c + '26', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }}>
            <Text style={{ color: c, fontSize: 22, fontWeight: '900' }}>{pct(pick.prob)}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
          <Pill text={riskLabel(pick.risk)} color={c} />
          <Text style={{ color: t.dim, fontSize: 12, marginLeft: 10 }}>Conf: {p.confidenceLabel}</Text>
          <View style={{ marginLeft: 6 }}><Stars conf={p.confidence} /></View>
          <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12, flex: 1, textAlign: 'right' }}>{f.league ? f.league + ' · ' : ''}{timeOf(f.date)}</Text>
        </View>
        <Text style={{ color: t.dim, fontSize: 13, marginTop: 8 }}>{why ?? shortReason(pick, p)}</Text>
      </View>
    </Pressable>
  );
}

export function PickCard({ title, pick }: { title: string; pick: Pick | null }) {
  const t = useTheme();
  if (!pick) return null;
  const c = riskColor(t, pick.risk);
  return (
    <Card accent={c}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pill text={`${title} · ${riskLabel(pick.risk)}`} color={c} />
        <Text style={{ color: c, fontSize: 24, fontWeight: '900' }}>{pct(pick.prob)}</Text>
      </View>
      <Text style={{ color: t.text, fontSize: 18, fontWeight: '800', marginTop: 10 }}>{pick.selection}</Text>
      <Text style={{ color: t.dim, fontSize: 13, marginTop: 2 }}>{pick.market}  ·  fair odds {pick.fairOdds.toFixed(2)}</Text>
    </Card>
  );
}

export function MatchRow({ f, p, onPress }: { f: Fixture; p?: Prediction; onPress: () => void }) {
  const t = useTheme();
  const fav = p ? (p.p1 >= p.p2 ? { n: f.home, v: p.p1 } : { n: f.away, v: p.p2 }) : null;
  return (
    <Card onPress={onPress} style={{ paddingVertical: 12, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ color: t.dim, width: 48, fontSize: 14, fontWeight: '700' }}>{timeOf(f.date)}</Text>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><TeamBadge name={f.home} uri={f.homeLogo} size={22} /><Text numberOfLines={1} style={{ color: t.text, fontWeight: '700', marginLeft: 8, flex: 1 }}>{f.home}</Text></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}><TeamBadge name={f.away} uri={f.awayLogo} size={22} /><Text numberOfLines={1} style={{ color: t.text, fontWeight: '700', marginLeft: 8, flex: 1 }}>{f.away}</Text></View>
        </View>
        {fav ? (
          <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
            <Text style={{ color: t.accent, fontSize: 19, fontWeight: '900' }}>{pct(fav.v)}</Text>
            <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12, maxWidth: 90 }}>{fav.n}</Text>
          </View>
        ) : <Text style={{ color: t.dim, fontSize: 12 }}>No prediction</Text>}
      </View>
    </Card>
  );
}

export function Header({ title, onBack, right }: { title: string; onBack?: () => void; right?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, minHeight: 44 }}>
      {onBack && <Pressable onPress={onBack} hitSlop={12} style={{ marginRight: 12 }}><Text style={{ color: t.text, fontSize: 26 }}>←</Text></Pressable>}
      <Text numberOfLines={1} style={[T.title, { color: t.text, flex: 1, fontSize: onBack ? 20 : 26 }]}>{title}</Text>
      {right}
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  const t = useTheme();
  return <Text style={{ color: t.dim, paddingVertical: 12, textAlign: 'center' }}>{text}</Text>;
}

export const NONE = 'No sufficiently supported predictions available.';
export type { Theme };
