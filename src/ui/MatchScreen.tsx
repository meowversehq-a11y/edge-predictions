import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { predict, valueEdge } from '../engine/predict';
import { Adjustments, League, Risk } from '../engine/types';
import { Bar, Card, H, PickCard, TeamCard, s } from './parts';
import { C, pct, riskColor, riskLabel } from './theme';

export default function MatchScreen({ league, home, away, date, onBack }: { league: League; home: string; away: string; date: string; onBack: () => void }) {
  const [adj, setAdj] = useState<Adjustments>({});
  const [odds, setOdds] = useState({ h: '', d: '', a: '' });
  const p = useMemo(() => predict(league, home, away, adj), [league, home, away, adj]);
  const toggle = (k: keyof Adjustments) => setAdj((a) => ({ ...a, [k]: !a[k] }));
  const tiers: Risk[] = ['LOW', 'MEDIUM', 'HIGH'];
  const edge = (v: string, prob: number) => { const o = parseFloat(v); return o > 1 ? valueEdge(prob, o) : null; };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Pressable onPress={onBack}><Text style={{ color: C.accent, fontWeight: '700', marginBottom: 10 }}>‹ Back</Text></Pressable>
      <Text style={{ color: C.text, fontSize: 22, fontWeight: '800' }}>{home} vs {away}</Text>
      <Text style={s.dim}>{new Date(date).toLocaleString()}  ·  data confidence: {p.confidenceLabel} ({p.confidence}%)</Text>

      <Card style={{ marginTop: 12 }}>
        <H>Result probabilities</H>
        <Bar parts={[{ p: p.p1, color: C.blue, label: home }, { p: p.pX, color: C.dim, label: 'Draw' }, { p: p.p2, color: C.accent, label: away }]} />
        <View style={[s.row, { justifyContent: 'space-around', marginTop: 10 }]}>
          <View style={{ alignItems: 'center' }}><Text style={s.big}>{p.homeXg}</Text><Text style={s.dim}>{home} xG</Text></View>
          <View style={{ alignItems: 'center' }}><Text style={s.big}>{p.totalXg}</Text><Text style={s.dim}>total goals</Text></View>
          <View style={{ alignItems: 'center' }}><Text style={s.big}>{p.awayXg}</Text><Text style={s.dim}>{away} xG</Text></View>
        </View>
        <Text style={[s.dim, { marginTop: 10 }]}>Most likely score {p.mostLikely}  ·  BTTS yes {pct(p.bttsYes)} / no {pct(1 - p.bttsYes)}</Text>
      </Card>

      <H>Recommended picks</H>
      <PickCard title="Safest" pick={p.safest} />
      <PickCard title="Balanced" pick={p.balanced} />
      <PickCard title="Bold" pick={p.bold} />

      <Card>
        <H>Goals markets</H>
        {['0.5', '1.5', '2.5', '3.5', '4.5'].map((l) => (
          <View key={l} style={[s.row, { justifyContent: 'space-between', paddingVertical: 4 }]}>
            <Text style={{ color: C.text }}>Over {l}</Text>
            <Text style={{ color: C.text, fontWeight: '700' }}>{pct(p.over[l])}  <Text style={s.dim}>(under {pct(1 - p.over[l])})</Text></Text>
          </View>
        ))}
        <Text style={[s.dim, { marginTop: 8 }]}>Likeliest scorelines: {p.topScores.map((t) => `${t.score} (${pct(t.prob)})`).join('  ·  ')}</Text>
      </Card>

      <Card>
        <H>Team news adjustments</H>
        <Text style={[s.dim, { marginBottom: 6 }]}>Switch on if a key player is confirmed out. The model trims that side by about 10%.</Text>
        {([['homeAttackerOut', `${home}: key attacker out`], ['homeDefenderOut', `${home}: key defender out`], ['awayAttackerOut', `${away}: key attacker out`], ['awayDefenderOut', `${away}: key defender out`]] as [keyof Adjustments, string][]).map(([k, label]) => (
          <View key={k} style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={{ color: C.text }}>{label}</Text>
            <Switch value={!!adj[k]} onValueChange={() => toggle(k)} trackColor={{ true: C.accent }} />
          </View>
        ))}
      </Card>

      <Card>
        <H>Compare with bookmaker odds</H>
        <Text style={[s.dim, { marginBottom: 6 }]}>Enter the odds you see. A positive value means the model thinks the price is too generous.</Text>
        {([['h', home, p.p1], ['d', 'Draw', p.pX], ['a', away, p.p2]] as ['h' | 'd' | 'a', string, number][]).map(([k, label, prob]) => {
          const e = edge(odds[k], prob);
          return (
            <View key={k} style={[s.row, { justifyContent: 'space-between', marginBottom: 6 }]}>
              <Text style={{ color: C.text, flex: 1 }}>{label}  <Text style={s.dim}>fair {(1 / prob).toFixed(2)}</Text></Text>
              <TextInput value={odds[k]} onChangeText={(t) => setOdds((o) => ({ ...o, [k]: t }))} keyboardType="decimal-pad" placeholder="odds" placeholderTextColor={C.dim}
                style={{ width: 70, color: C.text, borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 6, textAlign: 'center' }} />
              <Text style={{ width: 70, textAlign: 'right', fontWeight: '700', color: e == null ? C.dim : e > 0 ? C.low : C.high }}>{e == null ? '' : `${e > 0 ? '+' : ''}${e}%`}</Text>
            </View>
          );
        })}
      </Card>

      <H>All markets by risk</H>
      {tiers.map((t) => {
        const list = p.picks.filter((x) => x.risk === t).slice(0, 8);
        if (!list.length) return null;
        return (
          <Card key={t}>
            <Text style={{ color: riskColor(t), fontWeight: '800', marginBottom: 6 }}>{riskLabel(t).toUpperCase()}</Text>
            {list.map((x, i) => (
              <View key={i} style={[s.row, { justifyContent: 'space-between', paddingVertical: 4 }]}>
                <Text style={{ color: C.text, flex: 1 }}>{x.selection} <Text style={s.dim}>· {x.market}</Text></Text>
                <Text style={{ color: C.text, fontWeight: '700' }}>{pct(x.prob)}  <Text style={s.dim}>@{x.fairOdds.toFixed(2)}</Text></Text>
              </View>
            ))}
          </Card>
        );
      })}

      <H>Scouting report</H>
      <TeamCard p={p.homeProfile} />
      <TeamCard p={p.awayProfile} />
      <Card>
        <H>Head to head (this season's data)</H>
        {p.h2h.played ? (
          <Text style={{ color: C.text }}>{p.h2h.played} meetings: {home} {p.h2h.homeWins}W, {p.h2h.draws}D, {away} {p.h2h.awayWins}W  ·  {p.h2h.avgGoals} goals/game</Text>
        ) : <Text style={s.dim}>No meetings in the loaded data.</Text>}
      </Card>

      <Text style={[s.dim, { textAlign: 'center', marginTop: 8 }]}>
        Probabilities are statistical estimates, not guarantees. For information and entertainment only. Never stake money you cannot afford to lose.
      </Text>
    </ScrollView>
  );
}
