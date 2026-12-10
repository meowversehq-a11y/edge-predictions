import React from 'react';
import { Image, Text, View } from 'react-native';
import { Row } from '../engine/picks';
import { shortReason } from '../engine/picks';
import { Fixture, Prediction } from '../engine/types';
import { Card, Pill } from './parts';
import { pct, riskColor, riskLabel, useTheme } from './theme';

export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const whenOf = (iso: string) => new Date(iso).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function Logo({ uri, size = 26 }: { uri?: string; size?: number }) {
  const t = useTheme();
  if (!uri) return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.soft }} />;
  return <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="contain" />;
}

const leagueLine = (f: Fixture) => [f.league, f.country].filter(Boolean).join(' · ');

export function PredictionCard({ row, onPress, why }: { row: Row; onPress: () => void; why?: string }) {
  const t = useTheme();
  const { f, p, pick } = row;
  const col = riskColor(t, pick.risk);
  return (
    <Card onPress={onPress}>
      {!!leagueLine(f) && <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12, marginBottom: 8 }}>{leagueLine(f)}  ·  {whenOf(f.date)}</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Logo uri={f.homeLogo} /><Text numberOfLines={1} style={{ flex: 1, color: t.text, fontWeight: '700', fontSize: 15, marginLeft: 8 }}>{f.home}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
        <Logo uri={f.awayLogo} /><Text numberOfLines={1} style={{ flex: 1, color: t.text, fontWeight: '700', fontSize: 15, marginLeft: 8 }}>{f.away}</Text>
      </View>
      <View style={{ height: 1, backgroundColor: t.line, marginVertical: 12 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={{ color: t.dim, fontSize: 12 }}>{pick.market}</Text>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>{pick.selection}</Text>
        </View>
        <Text style={{ color: col, fontSize: 26, fontWeight: '800' }}>{pct(pick.prob)}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
        <Pill text={riskLabel(pick.risk)} color={col} />
        <Text style={{ color: t.dim, marginLeft: 10, fontSize: 13 }}>Model confidence: {p.confidenceLabel}</Text>
      </View>
      <Text style={{ color: t.dim, fontSize: 13, marginTop: 8 }}>{why ?? shortReason(pick, p)}</Text>
    </Card>
  );
}

export function MatchRow({ f, p, note, onPress }: { f: Fixture; p?: Prediction; note?: string; onPress: () => void }) {
  const t = useTheme();
  const fav = p ? (p.p1 >= p.p2 ? { n: f.home, v: p.p1 } : { n: f.away, v: p.p2 }) : null;
  return (
    <Card onPress={onPress} style={{ paddingVertical: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ color: t.dim, width: 50, fontSize: 14 }}>{timeOf(f.date)}</Text>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><Logo uri={f.homeLogo} size={20} /><Text numberOfLines={1} style={{ color: t.text, fontWeight: '700', marginLeft: 6, flex: 1 }}>{f.home}</Text></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}><Logo uri={f.awayLogo} size={20} /><Text numberOfLines={1} style={{ color: t.text, fontWeight: '700', marginLeft: 6, flex: 1 }}>{f.away}</Text></View>
        </View>
        {fav ? (
          <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
            <Text style={{ color: t.accent, fontSize: 18, fontWeight: '800' }}>{pct(fav.v)}</Text>
            <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12, maxWidth: 90 }}>{fav.n}</Text>
          </View>
        ) : <Text style={{ color: t.dim, fontSize: 12, maxWidth: 90, textAlign: 'right' }}>{note ?? 'Not analysed'}</Text>}
      </View>
    </Card>
  );
}
