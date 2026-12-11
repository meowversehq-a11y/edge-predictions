import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { summarize } from '../engine/history';
import { Pick } from '../engine/types';
import { useApp } from '../state';
import { useBacktest } from '../useBacktest';
import { Card, Header, Label, Pill, TeamBadge, whenOf } from '../ui/kit';
import { pct, riskColor, riskLabel, useTheme } from '../ui/theme';

type Opt = { key: string; label: string; sub?: string };
function Picker({ visible, title, options, onSelect, onClose }: { visible: boolean; title: string; options: Opt[]; onSelect: (k: string) => void; onClose: () => void }) {
  const t = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: '#000A', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: t.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: 36, maxHeight: '75%' }}>
          <Text style={{ color: t.text, fontWeight: '900', fontSize: 17, marginBottom: 8 }}>{title}</Text>
          <ScrollView>
            {options.length === 0 && <Text style={{ color: t.dim, paddingVertical: 12 }}>Nothing to choose yet.</Text>}
            {options.map((o) => (
              <Pressable key={o.key} onPress={() => { onSelect(o.key); onClose(); }} style={{ paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: t.line }}>
                <Text style={{ color: t.text, fontWeight: '700' }}>{o.label}</Text>
                {!!o.sub && <Text style={{ color: t.dim, fontSize: 12, marginTop: 2 }}>{o.sub}</Text>}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

const Field = ({ label, value, onPress }: { label: string; value: string; onPress: () => void }) => {
  const t = useTheme();
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: t.dim, fontWeight: '700', marginBottom: 6 }}>{label}</Text>
      <Pressable onPress={onPress} style={{ backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 14, padding: 14, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text numberOfLines={1} style={{ color: t.text, fontWeight: '700', flex: 1 }}>{value}</Text><Text style={{ color: t.dim }}>▾</Text>
      </Pressable>
    </View>
  );
};

export default function Builder() {
  const t = useTheme();
  const { upcoming, preds, comps, back, open } = useApp();
  const { recs, busy } = useBacktest(comps, true);
  const stats = useMemo(() => summarize(recs), [recs]);
  const withPred = upcoming.filter((f) => preds.get(f.id)?.enoughData);
  const [fid, setFid] = useState('');
  const [ka, setKa] = useState(''), [kb, setKb] = useState('');
  const [modal, setModal] = useState<'match' | 'a' | 'b' | null>(null);
  const [shown, setShown] = useState(false);

  const f = withPred.find((x) => x.id === fid), p = f ? preds.get(f.id)! : null;
  const opts: Opt[] = p ? p.picks.filter((x) => x.market !== 'Correct score').map((x) => ({ key: `${x.market}|${x.selection}`, label: `${x.selection} · ${x.market}`, sub: `${pct(x.prob)} · fair odds ${x.fairOdds.toFixed(2)}` })) : [];
  const find = (k: string): Pick | undefined => p?.picks.find((x) => `${x.market}|${x.selection}` === k);
  const A = find(ka), B = find(kb);
  const calib = (x?: Pick) => { const b = stats.calibration.find((c) => { const [lo, hi] = c.bucket.replace('%', '').split('-').map(Number); return x && x.prob * 100 >= lo && x.prob * 100 < hi + (hi >= 100 ? 1 : 0); }); return b; };

  const col = (x: Pick) => {
    const c = calib(x);
    return (
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text numberOfLines={2} style={{ color: t.text, fontWeight: '800', textAlign: 'center', minHeight: 36 }}>{x.selection}</Text>
        <Text style={{ color: t.dim, fontSize: 12, textAlign: 'center' }}>{x.market}</Text>
        <Text style={{ color: riskColor(t, x.risk), fontSize: 30, fontWeight: '900', marginTop: 6 }}>{pct(x.prob)}</Text>
        <Text style={{ color: t.dim, marginTop: 2 }}>fair odds {x.fairOdds.toFixed(2)}</Text>
        <View style={{ marginTop: 8 }}><Pill text={riskLabel(x.risk)} color={riskColor(t, x.risk)} /></View>
        <Text style={{ color: t.dim, fontSize: 12, marginTop: 8, textAlign: 'center' }}>{c ? `At this level the model was right ${pct(c.actual)} (${c.n} picks, last 30 days)` : busy ? 'Checking history…' : 'No history at this level'}</Text>
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="🧪  Prediction Builder" onBack={back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }}>
        <Text style={{ color: t.dim, marginBottom: 14 }}>Pick a match and compare two markets side by side: how likely each is, what it would pay fairly, and how the model has done at that level.</Text>
        <Field label="Select match" value={f ? `${f.home} vs ${f.away}` : 'Choose a match'} onPress={() => setModal('match')} />
        {f && (
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }}>
            <TeamBadge name={f.home} uri={f.homeLogo} size={40} /><View style={{ alignItems: 'center' }}><Text style={{ color: t.dim, fontWeight: '800' }}>VS</Text><Text style={{ color: t.dim, fontSize: 12 }}>{whenOf(f.date)}</Text></View><TeamBadge name={f.away} uri={f.awayLogo} size={40} />
          </Card>
        )}
        <Field label="Choose market" value={A ? `${A.selection} · ${A.market}` : 'Choose a market'} onPress={() => (p ? setModal('a') : setModal('match'))} />
        <Field label="Compare with" value={B ? `${B.selection} · ${B.market}` : 'Choose another market'} onPress={() => (p ? setModal('b') : setModal('match'))} />
        <Pressable onPress={() => setShown(true)} disabled={!A || !B} style={{ backgroundColor: A && B ? t.accent : t.soft, borderRadius: 16, padding: 16, alignItems: 'center', marginBottom: 16 }}>
          <Text style={{ color: A && B ? t.on : t.dim, fontWeight: '900', fontSize: 16 }}>Compare Results</Text>
        </Pressable>
        {shown && A && B && (
          <>
            <Card accent={t.accent}>
              <View style={{ flexDirection: 'row' }}>{col(A)}<View style={{ width: 1, backgroundColor: t.line, marginHorizontal: 8 }} />{col(B)}</View>
              <View style={{ height: 1, backgroundColor: t.line, marginVertical: 12 }} />
              <Text style={{ color: t.text, textAlign: 'center', fontWeight: '700' }}>
                {Math.abs(A.prob - B.prob) < 0.01 ? 'Both are about equally likely.' : `${(A.prob > B.prob ? A : B).selection} is more likely by ${Math.round(Math.abs(A.prob - B.prob) * 100)} points.`}
              </Text>
              <Text style={{ color: t.dim, textAlign: 'center', fontSize: 12, marginTop: 6 }}>More likely does not mean better value: a safer pick pays less. Fair odds are 1 ÷ probability.</Text>
            </Card>
          </>
        )}
        <Card>
          <Label>Model record, last 30 days</Label>
          {busy && <Text style={{ color: t.dim }}>Replaying recent matches…</Text>}
          {!busy && stats.total === 0 && <Text style={{ color: t.dim }}>No results to replay yet. Follow some leagues first.</Text>}
          {stats.byMarket.slice(0, 4).map((m) => <Text key={m.market} style={{ color: t.text, marginTop: 4 }}>{m.market}: <Text style={{ color: t.accent, fontWeight: '800' }}>{pct(m.acc)}</Text> <Text style={{ color: t.dim }}>({m.n} picks)</Text></Text>)}
        </Card>
        <Pressable onPress={() => open({ name: 'manual' })}><Text style={{ color: t.accent, fontWeight: '800', textAlign: 'center' }}>Have numbers from a website? Add match data ›</Text></Pressable>
      </ScrollView>
      <Picker visible={modal === 'match'} title="Select match" onClose={() => setModal(null)} onSelect={(k) => { setFid(k); setKa(''); setKb(''); setShown(false); }}
        options={withPred.slice(0, 40).map((x) => ({ key: x.id, label: `${x.home} vs ${x.away}`, sub: `${x.league ?? ''} · ${whenOf(x.date)}` }))} />
      <Picker visible={modal === 'a'} title="Choose market" options={opts} onClose={() => setModal(null)} onSelect={(k) => { setKa(k); setShown(false); }} />
      <Picker visible={modal === 'b'} title="Compare with" options={opts} onClose={() => setModal(null)} onSelect={(k) => { setKb(k); setShown(false); }} />
    </View>
  );
}
