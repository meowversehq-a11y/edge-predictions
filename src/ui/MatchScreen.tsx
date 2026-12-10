import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { predict, valueEdge } from '../engine/predict';
import { Adjustments, Fixture, League } from '../engine/types';
import { selectionScore, why, wrong } from '../engine/picks';
import { Logo, whenOf } from './Cards';
import { Accordion, Card, KV, Label, PickCard, ProbBar, T, TeamBlock, tierRisk } from './parts';
import { pct, riskColor, riskLabel, useTheme } from './theme';

export default function MatchScreen({ league, fixture, onBack }: { league: League; fixture: Fixture; onBack: () => void }) {
  const { home, away, date } = fixture;
  const t = useTheme();
  const [adj, setAdj] = useState<Adjustments>({});
  const [odds, setOdds] = useState({ h: '', d: '', a: '' });
  const p = useMemo(() => predict(league, home, away, adj), [league, home, away, adj]);
  const toggle = (k: keyof Adjustments) => setAdj((a) => ({ ...a, [k]: !a[k] }));
  const best = useMemo(() => p.picks.filter((x) => x.market !== 'Correct score').sort((a, b) => selectionScore(b, p.confidence) - selectionScore(a, p.confidence))[0] ?? null, [p]);
  const edge = (v: string, prob: number) => { const o = parseFloat(v); return o > 1 ? valueEdge(prob, o) : null; };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      <Pressable onPress={onBack} hitSlop={12}><Text style={{ color: t.accent, fontSize: 16, fontWeight: '700', marginBottom: 12 }}>‹ Back</Text></Pressable>
      {!!fixture.league && <Text style={{ color: t.dim, marginBottom: 8 }}>{[fixture.league, fixture.country].filter(Boolean).join(' · ')}</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><Logo uri={fixture.homeLogo} size={34} /><Text style={[T.title, { color: t.text, fontSize: 24, marginLeft: 10, flex: 1 }]}>{home}</Text></View>
      <Text style={{ color: t.dim, fontSize: 15, marginVertical: 4 }}>vs</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><Logo uri={fixture.awayLogo} size={34} /><Text style={[T.title, { color: t.text, fontSize: 24, marginLeft: 10, flex: 1 }]}>{away}</Text></View>
      <Text style={{ color: t.dim, marginTop: 8, marginBottom: 16 }}>{whenOf(date)}  ·  Model confidence {p.confidenceLabel}</Text>

      <Card>
        <Label>Who wins</Label>
        <ProbBar p1={p.p1} pX={p.pX} p2={p.p2} home={home} away={away} />
      </Card>

      <Card>
        <Label>Goals</Label>
        <KV k="Expected goals" v={`${p.homeXg} – ${p.awayXg}`} bold />
        <KV k="Likeliest score" v={p.mostLikely} />
        <KV k="Both teams to score" v={`${pct(p.bttsYes)} yes`} />
        <KV k="Over 2.5 goals" v={pct(p.over['2.5'])} />
      </Card>

      {!p.safest && !p.balanced && !p.bold && <Card><Text style={{ color: t.dim }}>No sufficiently supported predictions available.</Text></Card>}
      <PickCard title="Safest" pick={p.safest} />
      <PickCard title="Balanced" pick={p.balanced} />
      <PickCard title="Bold" pick={p.bold} />

      {best && (
        <>
          <Accordion title="Why this prediction?" open>
            <Text style={{ color: t.text, fontWeight: '700', marginBottom: 6 }}>{best.selection} · {best.market}</Text>
            {why(best, p).map((x, i) => <Text key={i} style={{ color: t.dim, marginBottom: 6 }}>{x}</Text>)}
          </Accordion>
          <Accordion title="What could make this wrong?">
            {wrong(best, p).map((x, i) => <Text key={i} style={{ color: t.dim, marginBottom: 6 }}>• {x}</Text>)}
          </Accordion>
        </>
      )}

      <Accordion title="More goal markets">
        {['0.5', '1.5', '2.5', '3.5', '4.5'].map((l) => <KV key={l} k={`Over ${l}  ·  Under ${l}`} v={`${pct(p.over[l])}  /  ${pct(1 - p.over[l])}`} />)}
        <Text style={{ color: t.dim, marginTop: 8 }}>Likeliest scorelines: {p.topScores.map((x) => `${x.score} (${pct(x.prob)})`).join('  ·  ')}</Text>
      </Accordion>

      <Accordion title="Team form and scouting">
        <TeamBlock p={p.homeProfile} />
        <TeamBlock p={p.awayProfile} />
        <Text style={{ color: t.dim }}>
          {p.h2h.played ? `Head to head: ${p.h2h.played} meetings · ${home} ${p.h2h.homeWins}W, ${p.h2h.draws}D, ${away} ${p.h2h.awayWins}W` : 'No earlier meetings in the loaded data.'}
        </Text>
      </Accordion>

      <Accordion title="All markets by risk">
        {tierRisk.map((r) => {
          const list = p.picks.filter((x) => x.risk === r).slice(0, 8);
          if (!list.length) return null;
          return (
            <View key={r} style={{ marginBottom: 10 }}>
              <Text style={{ color: riskColor(t, r), fontWeight: '800', marginBottom: 2 }}>{riskLabel(r)}</Text>
              {list.map((x, i) => <KV key={i} k={`${x.selection} · ${x.market}`} v={`${pct(x.prob)}  @${x.fairOdds.toFixed(2)}`} />)}
            </View>
          );
        })}
      </Accordion>

      <Accordion title="Team news">
        <Text style={{ color: t.dim, marginBottom: 6 }}>Switch on if a key player is confirmed out. The prediction updates straight away.</Text>
        {([['homeAttackerOut', `${home}: key attacker out`], ['homeDefenderOut', `${home}: key defender out`], ['awayAttackerOut', `${away}: key attacker out`], ['awayDefenderOut', `${away}: key defender out`]] as [keyof Adjustments, string][]).map(([k, label]) => (
          <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
            <Text style={{ color: t.text, flex: 1 }}>{label}</Text>
            <Switch value={!!adj[k]} onValueChange={() => toggle(k)} trackColor={{ true: t.accent, false: t.line }} />
          </View>
        ))}
      </Accordion>

      <Accordion title="Compare with bookmaker odds">
        <Text style={{ color: t.dim, marginBottom: 8 }}>Type the odds you see. Green means the price is better than the model's fair price.</Text>
        {([['h', home, p.p1], ['d', 'Draw', p.pX], ['a', away, p.p2]] as ['h' | 'd' | 'a', string, number][]).map(([k, label, prob]) => {
          const e = edge(odds[k], prob);
          return (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ color: t.text, flex: 1 }} numberOfLines={1}>{label} <Text style={{ color: t.dim }}>fair {(1 / prob).toFixed(2)}</Text></Text>
              <TextInput value={odds[k]} onChangeText={(v) => setOdds((o) => ({ ...o, [k]: v }))} keyboardType="decimal-pad" placeholder="odds" placeholderTextColor={t.dim}
                style={{ width: 72, color: t.text, backgroundColor: t.soft, borderRadius: 8, padding: 8, textAlign: 'center' }} />
              <Text style={{ width: 66, textAlign: 'right', fontWeight: '700', color: e == null ? t.dim : e > 0 ? t.low : t.high }}>{e == null ? '' : `${e > 0 ? '+' : ''}${e}%`}</Text>
            </View>
          );
        })}
      </Accordion>

      <Text style={{ color: t.dim, textAlign: 'center', fontSize: 12, marginTop: 8 }}>
        Estimates, not guarantees. For information and entertainment only.
      </Text>
    </ScrollView>
  );
}
