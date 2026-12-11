import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { summarize } from '../engine/history';
import { useBacktest } from '../useBacktest';
import { useApp } from '../state';
import { AnimBar, Card, Chip, Header, Label, Pill } from '../ui/kit';
import { pct, riskColor, riskLabel, useTheme } from '../ui/theme';

export default function Performance() {
  const t = useTheme();
  const { recs, comps, mode, settings, resetRecs, open } = useApp();
  const [view, setView] = useState<'tracked' | 'backtest'>('tracked');
  const { recs: bt, busy } = useBacktest(comps, view === 'backtest');

  const data = view === 'tracked' ? recs : bt;
  const s = useMemo(() => summarize(data), [data]);
  const recent = useMemo(() => [...data].filter((r) => r.result).sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, 8), [data]);
  const days = s.byDay.slice(-14);
  const pending = recs.filter((r) => !r.result).length;

  return (
    <View style={{ flex: 1 }}>
      <Header title="📈  Performance" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }}>
        <View style={{ flexDirection: 'row', marginBottom: 12 }}>
          <Chip label={`Tracked (${recs.filter((r) => r.result).length})`} on={view === 'tracked'} onPress={() => setView('tracked')} />
          <Chip label="Backtest · last 30 days" on={view === 'backtest'} onPress={() => setView('backtest')} />
        </View>
        {mode === 'demo' && <Text style={{ color: t.medium, marginBottom: 10 }}>Demo mode: tracked predictions are not saved, and the backtest runs on simulated results.</Text>}
        {view === 'tracked' && <Text style={{ color: t.dim, marginBottom: 12 }}>Every pick is saved before kickoff and never changed, then scored when the result arrives. {pending} waiting for results.</Text>}
        {view === 'backtest' && <Text style={{ color: t.dim, marginBottom: 12 }}>The model replays the last 30 days. For each day it only sees matches played before that day, so nothing is peeked at.</Text>}
        {busy && <ActivityIndicator color={t.accent} style={{ marginVertical: 20 }} />}

        {!busy && s.total === 0 && (
          <Card><Text style={{ color: t.text, fontWeight: '800' }}>Nothing to score yet</Text><Text style={{ color: t.dim, marginTop: 4 }}>{view === 'tracked' ? 'Open the app on match days. Predictions are saved automatically and show up here once those matches finish. The Backtest tab shows how the model would have done already.' : 'Follow some leagues so there are results to replay.'}</Text></Card>
        )}

        {s.total > 0 && (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Card style={{ width: '48.5%', alignItems: 'center' }}><Text style={{ color: t.accent, fontSize: 34, fontWeight: '900' }}>{pct(s.accuracy!)}</Text><Text style={{ color: t.dim }}>Overall accuracy</Text></Card>
              <Card style={{ width: '48.5%', alignItems: 'center' }}><Text style={{ color: t.text, fontSize: 34, fontWeight: '900' }}>{s.total}</Text><Text style={{ color: t.dim }}>Scored predictions</Text></Card>
            </View>

            {days.length > 1 && (
              <Card>
                <Label>Accuracy by day</Label>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110 }}>
                  {days.map((d) => (
                    <View key={d.day} style={{ flex: 1, alignItems: 'center' }}>
                      <View style={{ width: '60%', height: Math.max(4, d.acc * 90), borderRadius: 4, backgroundColor: d.acc >= 0.6 ? t.low : d.acc >= 0.45 ? t.medium : t.high }} />
                      <Text style={{ color: t.dim, fontSize: 9, marginTop: 4 }}>{d.day.slice(8)}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            )}

            <Card>
              <Label>By risk level</Label>
              <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
                {(['LOW', 'MEDIUM', 'HIGH'] as const).map((r) => (
                  <View key={r} style={{ alignItems: 'center' }}>
                    <View style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 6, borderColor: riskColor(t, r), alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: t.text, fontWeight: '900', fontSize: 20 }}>{s.byRisk[r].acc == null ? '–' : pct(s.byRisk[r].acc!)}</Text>
                    </View>
                    <Text style={{ color: riskColor(t, r), fontWeight: '800', marginTop: 6 }}>{riskLabel(r).replace(' Risk', '')}</Text>
                    <Text style={{ color: t.dim, fontSize: 12 }}>{s.byRisk[r].n} picks</Text>
                  </View>
                ))}
              </View>
            </Card>

            <Card>
              <Label>By market</Label>
              {s.byMarket.slice(0, 6).map((m) => (
                <View key={m.market} style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}><Text style={{ color: t.text }}>{m.market} <Text style={{ color: t.dim }}>({m.n})</Text></Text><Text style={{ color: t.accent, fontWeight: '800' }}>{pct(m.acc)}</Text></View>
                  <AnimBar value={m.acc} color={t.accent} height={7} />
                </View>
              ))}
            </Card>

            <Card>
              <Label>Quality scores</Label>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: t.dim }}>Brier score (lower is better)</Text><Text style={{ color: t.text, fontWeight: '800' }}>{s.brier!.toFixed(3)}</Text></View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}><Text style={{ color: t.dim }}>Log loss (lower is better)</Text><Text style={{ color: t.text, fontWeight: '800' }}>{s.logLoss!.toFixed(3)}</Text></View>
              <Text style={{ color: t.dim, fontSize: 12, marginTop: 10 }}>Calibration: when the model said…</Text>
              {s.calibration.map((c) => <Text key={c.bucket} style={{ color: t.text, fontSize: 13, marginTop: 4 }}>{c.bucket}: right {pct(c.actual)} of the time (said {pct(c.predicted)}, {c.n} picks)</Text>)}
            </Card>

            <Label>Recent results</Label>
            {recent.map((r) => (
              <View key={r.key + (r.backtest ? 'b' : '')} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: t.line }}>
                <Pill text={r.result === 'W' ? 'WIN ✓' : r.result === 'P' ? 'PUSH' : 'LOSS ✕'} color={r.result === 'W' ? t.low : r.result === 'P' ? t.dim : t.high} solid />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text numberOfLines={1} style={{ color: t.text, fontWeight: '700' }}>{r.home} {r.score} {r.away}</Text>
                  <Text numberOfLines={1} style={{ color: t.dim, fontSize: 12 }}>{r.selection} · {r.market} · {pct(r.prob)}</Text>
                </View>
              </View>
            ))}
          </>
        )}
        {view === 'tracked' && recs.length > 0 && <Text onPress={resetRecs} style={{ color: t.high, textAlign: 'center', marginTop: 20, fontWeight: '700' }}>Clear saved history</Text>}
      </ScrollView>
    </View>
  );
}
