import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { topRows } from '../engine/picks';
import { useApp } from '../state';
import { Card, Pill, Stars, TeamBadge, timeOf, whenOf } from '../ui/kit';
import { pct, riskColor, riskLabel, useTheme } from '../ui/theme';

function PulseDot({ color }: { color: string }) {
  const a = useRef(new Animated.Value(0.3)).current;
  useEffect(() => { Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 700, useNativeDriver: true }), Animated.timing(a, { toValue: 0.3, duration: 700, useNativeDriver: true })])).start(); }, [a]);
  return <Animated.View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color, opacity: a, marginRight: 6 }} />;
}

export default function Home() {
  const t = useTheme();
  const { mode, upcoming, preds, itemsOf, loading, err, live, loadedAt, settings, open, setTab, reload } = useApp();
  const items = itemsOf(upcoming);
  const best = topRows(itemsOf(upcoming.filter((f) => +new Date(f.date) < Date.now() + 3 * 86400000)), 'all')[0];
  const featured = upcoming.slice(0, 8);

  const tiles: { icon: string; title: string; sub: string; on: () => void }[] = [
    { icon: '📅', title: 'Daily Predictions', sub: 'Next 7 days', on: () => setTab('daily') },
    { icon: '🏆', title: 'Top Picks', sub: 'Best selections', on: () => setTab('picks') },
    { icon: '🌍', title: 'All Leagues', sub: `${settings.leagues.length} followed`, on: () => setTab('leagues') },
    { icon: '📈', title: 'Performance', sub: 'Track results', on: () => setTab('results') },
    { icon: '🧪', title: 'Prediction Builder', sub: 'Compare markets', on: () => open({ name: 'builder' }) },
    { icon: '✍️', title: 'Add Match Data', sub: 'From any website', on: () => open({ name: 'manual' }) },
  ];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
      {/* hero */}
      <View style={{ height: 250, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <View style={{ position: 'absolute', width: 380, height: 380, borderRadius: 190, backgroundColor: t.accent, opacity: 0.06 }} />
        <View style={{ position: 'absolute', width: 270, height: 270, borderRadius: 135, borderWidth: 1.5, borderColor: t.accent, opacity: 0.25 }} />
        <View style={{ position: 'absolute', width: 190, height: 190, borderRadius: 95, borderWidth: 1.5, borderColor: t.accent, opacity: 0.4 }} />
        <Text style={{ fontSize: 76 }}>⚽</Text>
        <Text style={{ color: t.text, fontSize: 34, fontWeight: '900', marginTop: 4 }}>Football <Text style={{ color: t.accent }}>AI</Text></Text>
        <Text style={{ color: t.dim, fontSize: 13, marginTop: 2 }}>Data-driven match intelligence</Text>
        <Pressable onPress={() => open({ name: 'settings' })} hitSlop={12} style={{ position: 'absolute', right: 16, top: 4 }}><Text style={{ fontSize: 24 }}>⚙️</Text></Pressable>
        {live.length > 0 && (
          <Pressable onPress={() => open({ name: 'live' })} style={{ position: 'absolute', left: 16, top: 6, flexDirection: 'row', alignItems: 'center', backgroundColor: t.live + '26', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
            <PulseDot color={t.live} /><Text style={{ color: t.live, fontWeight: '800' }}>{live.length} live now</Text>
          </Pressable>
        )}
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        {mode === 'demo' && (
          <Card onPress={() => open({ name: 'settings' })} accent={t.medium}>
            <Text style={{ color: t.text, fontWeight: '800' }}>Demo data (simulated)</Text>
            <Text style={{ color: t.dim, marginTop: 2 }}>Add your free football-data.org token in Settings for real matches.</Text>
          </Card>
        )}
        {loading && (
          <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentSoft }}>
            <Text style={{ color: t.text, fontWeight: '800' }}>Loading leagues… {loading.done} of {loading.total}</Text>
            <Text style={{ color: t.dim, fontSize: 13, marginTop: 2 }}>The free plan allows 10 requests a minute, so this takes a moment the first time.</Text>
          </Card>
        )}
        {!!err && <Card accent={t.high}><Text style={{ color: t.high, fontWeight: '700' }}>{err}</Text><Pressable onPress={() => reload(true)}><Text style={{ color: t.accent, fontWeight: '800', marginTop: 8 }}>Try again ›</Text></Pressable></Card>}

        {/* pick of the day */}
        <Card accent={t.accent} onPress={best ? () => open({ name: 'match', f: best.f }) : undefined}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
            <Text style={{ fontSize: 18 }}>⭐</Text>
            <Text style={{ color: t.accent, fontWeight: '900', fontSize: 15, marginLeft: 6, flex: 1 }}>Pick of the day</Text>
            {best && <Pill text={riskLabel(best.pick.risk)} color={riskColor(t, best.pick.risk)} />}
          </View>
          {best ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text numberOfLines={1} style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>{best.f.home} vs {best.f.away}</Text>
                <Text style={{ color: t.accent, fontWeight: '800', fontSize: 18, marginTop: 4 }}>{best.pick.selection}{best.pick.market === 'Total goals' ? ' Goals' : ''}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}><Text style={{ color: t.dim, fontSize: 12, marginRight: 6 }}>Confidence</Text><Stars conf={best.p.confidence} /></View>
                <Text style={{ color: t.dim, fontSize: 12, marginTop: 4 }}>{whenOf(best.f.date)}</Text>
              </View>
              <Text style={{ color: t.accent, fontSize: 40, fontWeight: '900' }}>{pct(best.pick.prob)}</Text>
            </View>
          ) : <Text style={{ color: t.dim }}>No sufficiently supported predictions available yet.</Text>}
        </Card>

        {/* tiles */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {tiles.map((x) => (
            <Pressable key={x.title} onPress={x.on} style={({ pressed }) => ({ width: '48.5%', backgroundColor: t.card, borderRadius: 18, borderWidth: 1, borderColor: t.line, padding: 16, marginBottom: 12, opacity: pressed ? 0.8 : 1 })}>
              <Text style={{ fontSize: 30 }}>{x.icon}</Text>
              <Text style={{ color: t.text, fontWeight: '800', fontSize: 15, marginTop: 8 }}>{x.title}</Text>
              <Text style={{ color: t.dim, fontSize: 12, marginTop: 2 }}>{x.sub}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, marginBottom: 10 }}>
          <Text style={{ color: t.text, fontWeight: '900', fontSize: 18 }}>Featured matches</Text>
          <Pressable onPress={() => setTab('daily')}><Text style={{ color: t.accent, fontWeight: '800' }}>See All ›</Text></Pressable>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
        {featured.length === 0 && <Text style={{ color: t.dim }}>No upcoming matches loaded yet.</Text>}
        {featured.map((f) => {
          const p = preds.get(f.id);
          return (
            <Pressable key={f.id} onPress={() => open({ name: 'match', f })} style={{ width: 210, backgroundColor: t.card, borderRadius: 18, borderWidth: 1, borderColor: t.line, padding: 14, marginRight: 12 }}>
              {!!f.league && <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12, marginBottom: 10 }}>{f.league}</Text>}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ alignItems: 'center', width: 80 }}><TeamBadge name={f.home} uri={f.homeLogo} size={42} /><Text numberOfLines={1} style={{ color: t.text, fontWeight: '700', marginTop: 6, fontSize: 13 }}>{f.home}</Text></View>
                <Text style={{ color: t.dim, fontWeight: '800' }}>VS</Text>
                <View style={{ alignItems: 'center', width: 80 }}><TeamBadge name={f.away} uri={f.awayLogo} size={42} /><Text numberOfLines={1} style={{ color: t.text, fontWeight: '700', marginTop: 6, fontSize: 13 }}>{f.away}</Text></View>
              </View>
              <Text style={{ color: t.dim, fontSize: 12, textAlign: 'center', marginTop: 10 }}>{whenOf(f.date)}</Text>
              {p?.enoughData && <Text style={{ color: t.accent, fontWeight: '800', textAlign: 'center', marginTop: 4 }}>{p.p1 >= p.p2 ? f.home : f.away} {pct(Math.max(p.p1, p.p2))}</Text>}
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={{ color: t.dim, fontSize: 12, textAlign: 'center', marginTop: 20, paddingHorizontal: 24 }}>
        {items.length} matches with predictions{loadedAt ? ` · data updated ${timeOf(new Date(loadedAt).toISOString())}` : ''}. Estimates, not guarantees. For information and entertainment only.
      </Text>
    </ScrollView>
  );
}
