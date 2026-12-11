import React, { useEffect } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { predictLive } from '../engine/live';
import { useApp } from '../state';
import { Card, Header, Pill, ProbBar } from '../ui/kit';
import { pct, useTheme } from '../ui/theme';

export default function Live() {
  const t = useTheme();
  const { live, liveAt, liveErr, fetchLive, models, mode, back } = useApp();
  useEffect(() => { fetchLive(); const id = setInterval(fetchLive, 60000); return () => clearInterval(id); }, [fetchLive]);
  return (
    <View style={{ flex: 1 }}>
      <Header title="Live now" onBack={back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }} refreshControl={<RefreshControl refreshing={false} onRefresh={fetchLive} tintColor={t.accent} />}>
        <Text style={{ color: t.dim, fontSize: 12, marginBottom: 12 }}>{liveAt ? `Updated ${liveAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · refreshes every minute` : 'Loading…'}{mode === 'fd' ? ' · free plan scores can lag a few minutes' : ' · demo'}</Text>
        {!!liveErr && <Text style={{ color: t.high, marginBottom: 10 }}>{liveErr}</Text>}
        {live.length === 0 && <Card><Text style={{ color: t.text, fontWeight: '800' }}>No live matches right now</Text></Card>}
        {live.map((m) => {
          const lg = models[m.leagueKey ?? ''];
          const lp = lg ? predictLive(lg, m.home, m.away, m.hg, m.ag, m.minute) : null;
          return (
            <Card key={m.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <Pill text={m.status === 'PAUSED' ? 'Half time' : `LIVE ${m.minute}'`} color={t.live} />
                <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12, flex: 1, textAlign: 'right', marginLeft: 8 }}>{lp ? `final score likely ${lp.mostLikelyFinal}` : m.league ?? ''}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text numberOfLines={1} style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '700' }}>{m.home}</Text>
                <Text style={{ color: t.text, fontSize: 28, fontWeight: '900', marginHorizontal: 10 }}>{m.hg} – {m.ag}</Text>
                <Text numberOfLines={1} style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '700', textAlign: 'right' }}>{m.away}</Text>
              </View>
              {lp ? (
                <View style={{ marginTop: 14 }}>
                  <ProbBar p1={lp.p1} pX={lp.pX} p2={lp.p2} home={m.home} away={m.away} />
                  <View style={{ flexDirection: 'row', marginTop: 12 }}>
                    <Text style={{ color: t.dim, flex: 1 }}>Both score <Text style={{ color: t.text, fontWeight: '800' }}>{pct(lp.bttsYes)}</Text></Text>
                    <Text style={{ color: t.dim }}>Over 2.5 <Text style={{ color: t.text, fontWeight: '800' }}>{pct(lp.over['2.5'])}</Text></Text>
                  </View>
                </View>
              ) : <Text style={{ color: t.dim, fontSize: 12, marginTop: 8 }}>Follow this league to get live probabilities.</Text>}
            </Card>
          );
        })}
      </ScrollView>
    </View>
  );
}
