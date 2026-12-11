import React, { useMemo, useState } from 'react';
import { ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { manualPredict, ManualInput } from '../engine/manual';
import { selectionScore, why, wrong } from '../engine/picks';
import { predict, valueEdge } from '../engine/predict';
import { Adjustments, Fixture } from '../engine/types';
import { useApp } from '../state';
import { Accordion, Card, Header, KV, Label, NONE, PickCard, Pill, ProbRows, Stars, TeamBadge, TeamBlock, TIERS, whenOf } from '../ui/kit';
import { pct, riskColor, riskLabel, useTheme } from '../ui/theme';

export default function Match({ f, manual }: { f: Fixture; manual?: ManualInput }) {
  const t = useTheme();
  const { models, back } = useApp();
  const [tab, setTab] = useState<'Analysis' | 'Statistics' | 'Odds'>('Analysis');
  const [adj, setAdj] = useState<Adjustments>({});
  const [odds, setOdds] = useState({ h: '', d: '', a: '' });
  const p = useMemo(() => {
    if (manual) return manualPredict(manual, adj).p;
    const lg = models[f.leagueKey ?? ''];
    return lg ? predict(lg, f.home, f.away, adj) : null;
  }, [f, manual, models, adj]);
  const best = useMemo(() => (p ? p.picks.filter((x) => x.market !== 'Correct score').sort((a, b) => selectionScore(b, p.confidence) - selectionScore(a, p.confidence))[0] ?? null : null), [p]);

  if (!p) return <View><Header title="Match" onBack={back} /><Text style={{ color: t.dim, padding: 16 }}>This league has not loaded yet.</Text></View>;
  const { home, away } = f;
  const edge = (v: string, prob: number) => { const o = parseFloat(v); return o > 1 ? valueEdge(prob, o) : null; };
  const toggle = (k: keyof Adjustments) => setAdj((a) => ({ ...a, [k]: !a[k] }));

  return (
    <View style={{ flex: 1 }}>
      <Header title="Match Details" onBack={back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <Card>
          {!!f.league && <Pill text={`${f.league}${f.country ? ' · ' + f.country : ''}`} color={t.blue} />}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginTop: 14 }}>
            <View style={{ alignItems: 'center', width: 110 }}><TeamBadge name={home} uri={f.homeLogo} size={58} /><Text numberOfLines={2} style={{ color: t.text, fontWeight: '800', marginTop: 8, textAlign: 'center' }}>{home}</Text></View>
            <Text style={{ color: t.dim, fontSize: 18, fontWeight: '900' }}>VS</Text>
            <View style={{ alignItems: 'center', width: 110 }}><TeamBadge name={away} uri={f.awayLogo} size={58} /><Text numberOfLines={2} style={{ color: t.text, fontWeight: '800', marginTop: 8, textAlign: 'center' }}>{away}</Text></View>
          </View>
          <Text style={{ color: t.dim, textAlign: 'center', marginTop: 12 }}>{manual ? 'Your own numbers' : whenOf(f.date)}</Text>
        </Card>

        <View style={{ flexDirection: 'row', backgroundColor: t.card, borderRadius: 16, padding: 4, marginBottom: 14, borderWidth: 1, borderColor: t.line }}>
          {(['Analysis', 'Statistics', 'Odds'] as const).map((k) => (
            <Text key={k} onPress={() => setTab(k)} style={{ flex: 1, textAlign: 'center', paddingVertical: 10, borderRadius: 12, overflow: 'hidden', fontWeight: '800', color: tab === k ? t.on : t.text, backgroundColor: tab === k ? t.accent : 'transparent' }}>{k}</Text>
          ))}
        </View>

        {!p.enoughData && <Card accent={t.medium}><Text style={{ color: t.medium, fontWeight: '800' }}>Little data for this match</Text><Text style={{ color: t.dim, marginTop: 2 }}>One of the teams has fewer than 5 matches behind it, so treat every number here as a rough guide.</Text></Card>}

        {tab === 'Analysis' && (
          <>
            <Card>
              <Label>Prediction</Label>
              <ProbRows p1={p.p1} pX={p.pX} p2={p.p2} home={home} away={away} />
              <View style={{ height: 1, backgroundColor: t.line, marginVertical: 8 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                <Text style={{ color: t.dim }}>Risk level</Text>
                {best ? <Pill text={riskLabel(best.risk)} color={riskColor(t, best.risk)} solid /> : <Text style={{ color: t.dim }}>–</Text>}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
                <Text style={{ color: t.dim }}>Model confidence</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}><Stars conf={p.confidence} /><Text style={{ color: t.dim, marginLeft: 8 }}>{p.confidence}%</Text></View>
              </View>
            </Card>
            {!p.safest && !p.balanced && !p.bold && <Card><Text style={{ color: t.dim }}>{NONE}</Text></Card>}
            <PickCard title="Safest" pick={p.safest} />
            <PickCard title="Balanced" pick={p.balanced} />
            <PickCard title="Bold" pick={p.bold} />
            {best && (
              <>
                <Accordion title="Why this prediction?" open>
                  <Text style={{ color: t.text, fontWeight: '800', marginBottom: 6 }}>{best.selection} · {best.market}</Text>
                  {why(best, p).map((x, i) => <Text key={i} style={{ color: t.dim, marginBottom: 6 }}>{x}</Text>)}
                </Accordion>
                <Accordion title="What could make this wrong?">
                  {wrong(best, p).map((x, i) => <Text key={i} style={{ color: t.dim, marginBottom: 6 }}>• {x}</Text>)}
                </Accordion>
              </>
            )}
          </>
        )}

        {tab === 'Statistics' && (
          <>
            <Card>
              <Label>Goals</Label>
              <KV k="Expected goals" v={`${p.homeXg} – ${p.awayXg}`} bold />
              <KV k="Total expected goals" v={String(p.totalXg)} />
              <KV k="Likeliest score" v={p.mostLikely} />
              <KV k="Both teams to score" v={`${pct(p.bttsYes)} yes · ${pct(1 - p.bttsYes)} no`} />
              {['0.5', '1.5', '2.5', '3.5', '4.5'].map((l) => <KV key={l} k={`Over ${l}  ·  Under ${l}`} v={`${pct(p.over[l])}  /  ${pct(1 - p.over[l])}`} />)}
              <Text style={{ color: t.dim, marginTop: 8 }}>Likeliest scorelines: {p.topScores.map((x) => `${x.score} (${pct(x.prob)})`).join('  ·  ')}</Text>
            </Card>
            <Card>
              <Label>Scouting report</Label>
              <TeamBlock p={p.homeProfile} />
              <TeamBlock p={p.awayProfile} />
              <Text style={{ color: t.dim }}>{p.h2h.played ? `Head to head: ${p.h2h.played} meetings · ${home} ${p.h2h.homeWins}W, ${p.h2h.draws}D, ${away} ${p.h2h.awayWins}W` : manual ? '' : 'No earlier meetings in the loaded data.'}</Text>
            </Card>
          </>
        )}

        {tab === 'Odds' && (
          <>
            <Accordion title="Compare with bookmaker odds" open>
              <Text style={{ color: t.dim, marginBottom: 8 }}>Type the odds you see. Green means the price is better than the model's fair price.</Text>
              {([['h', home, p.p1], ['d', 'Draw', p.pX], ['a', away, p.p2]] as ['h' | 'd' | 'a', string, number][]).map(([k, label, prob]) => {
                const e = edge(odds[k], prob);
                return (
                  <View key={k} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                    <Text style={{ color: t.text, flex: 1 }} numberOfLines={1}>{label} <Text style={{ color: t.dim }}>fair {(1 / prob).toFixed(2)}</Text></Text>
                    <TextInput value={odds[k]} onChangeText={(v) => setOdds((o) => ({ ...o, [k]: v }))} keyboardType="decimal-pad" placeholder="odds" placeholderTextColor={t.dim} style={{ width: 72, color: t.text, backgroundColor: t.soft, borderRadius: 10, padding: 8, textAlign: 'center' }} />
                    <Text style={{ width: 66, textAlign: 'right', fontWeight: '800', color: e == null ? t.dim : e > 0 ? t.low : t.high }}>{e == null ? '' : `${e > 0 ? '+' : ''}${e}%`}</Text>
                  </View>
                );
              })}
            </Accordion>
            <Accordion title="Team news">
              <Text style={{ color: t.dim, marginBottom: 6 }}>Switch on if a key player is confirmed out. Every number on this screen updates.</Text>
              {([['homeAttackerOut', `${home}: key attacker out`], ['homeDefenderOut', `${home}: key defender out`], ['awayAttackerOut', `${away}: key attacker out`], ['awayDefenderOut', `${away}: key defender out`]] as [keyof Adjustments, string][]).map(([k, label]) => (
                <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
                  <Text style={{ color: t.text, flex: 1 }}>{label}</Text>
                  <Switch value={!!adj[k]} onValueChange={() => toggle(k)} trackColor={{ true: t.accent, false: t.line }} />
                </View>
              ))}
            </Accordion>
            <Accordion title="All markets by risk">
              {TIERS.map((r) => {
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
          </>
        )}
        <Text style={{ color: t.dim, textAlign: 'center', fontSize: 12, marginTop: 8 }}>Estimates, not guarantees. For information and entertainment only.</Text>
      </ScrollView>
    </View>
  );
}
