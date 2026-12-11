import React, { useState } from 'react';
import { ScrollView, Text, TextInput, View, Pressable } from 'react-native';
import { ManualInput } from '../engine/manual';
import { useApp } from '../state';
import { Card, Header } from '../ui/kit';
import { useTheme } from '../ui/theme';

export default function Manual() {
  const t = useTheme();
  const { back, open } = useApp();
  const [v, setV] = useState({ home: '', away: '', hGF: '', hGA: '', aGF: '', aGA: '', hForm: '', aForm: '', sample: '5', avg: '1.3' });
  const [err, setErr] = useState('');
  const set = (k: keyof typeof v) => (x: string) => setV((s) => ({ ...s, [k]: x }));
  const num = (s: string) => Number(s.replace(',', '.'));
  const input = (label: string, k: keyof typeof v, o: { num?: boolean; ph?: string; form?: boolean } = {}) => (
    <View style={{ flex: 1, marginRight: 8, marginBottom: 12 }}>
      <Text style={{ color: t.dim, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>{label}</Text>
      <TextInput value={v[k]} onChangeText={(x) => set(k)(o.form ? x.toUpperCase().replace(/[^WDL]/g, '').slice(0, 10) : x)} keyboardType={o.num ? 'decimal-pad' : 'default'} placeholder={o.ph} placeholderTextColor={t.dim} autoCapitalize={o.form ? 'characters' : 'words'}
        style={{ color: t.text, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 }} />
    </View>
  );

  const go = () => {
    const n = { hGF: num(v.hGF), hGA: num(v.hGA), aGF: num(v.aGF), aGA: num(v.aGA), sample: Math.round(num(v.sample)), leagueAvg: num(v.avg) };
    if (!v.home.trim() || !v.away.trim()) return setErr('Enter both team names.');
    if ([n.hGF, n.hGA, n.aGF, n.aGA].some((x) => !Number.isFinite(x) || x < 0 || x > 6)) return setErr('Goals per game must be numbers between 0 and 6.');
    if (!(n.sample >= 1 && n.sample <= 40)) return setErr('Matches behind the averages must be between 1 and 40.');
    if (!(n.leagueAvg > 0.5 && n.leagueAvg < 3)) return setErr('League average goals per team should be between 0.5 and 3.');
    setErr('');
    const m: ManualInput = { home: v.home.trim(), away: v.away.trim(), ...n, hForm: v.hForm, aForm: v.aForm };
    open({ name: 'match', f: { id: 'manual', date: new Date().toISOString(), home: m.home, away: m.away, league: 'Your numbers' }, manual: m });
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="✍️  Add Match Data" onBack={back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={{ color: t.text, fontWeight: '800' }}>Use numbers from any website</Text>
          <Text style={{ color: t.dim, marginTop: 4 }}>On a team's page, find goals scored and conceded per game over their recent matches. Type them in and the app runs the same prediction engine on them, with the same risk rules. The fewer matches behind the numbers, the lower the confidence.</Text>
        </Card>
        <View style={{ flexDirection: 'row' }}>{input('Home team', 'home', { ph: 'e.g. Arsenal' })}{input('Away team', 'away', { ph: 'e.g. Everton' })}</View>
        <Text style={{ color: t.text, fontWeight: '800', marginBottom: 8 }}>Goals per game</Text>
        <View style={{ flexDirection: 'row' }}>{input('Home scored', 'hGF', { num: true, ph: '1.8' })}{input('Home conceded', 'hGA', { num: true, ph: '0.9' })}</View>
        <View style={{ flexDirection: 'row' }}>{input('Away scored', 'aGF', { num: true, ph: '1.2' })}{input('Away conceded', 'aGA', { num: true, ph: '1.5' })}</View>
        <Text style={{ color: t.text, fontWeight: '800', marginBottom: 8 }}>Optional</Text>
        <View style={{ flexDirection: 'row' }}>{input('Home form (W D L)', 'hForm', { form: true, ph: 'WWDLW' })}{input('Away form (W D L)', 'aForm', { form: true, ph: 'LDLWL' })}</View>
        <View style={{ flexDirection: 'row' }}>{input('Matches behind the averages', 'sample', { num: true })}{input('League avg goals / team / game', 'avg', { num: true })}</View>
        {!!err && <Text style={{ color: t.high, fontWeight: '700', marginBottom: 10 }}>{err}</Text>}
        <Pressable onPress={go} style={{ backgroundColor: t.accent, borderRadius: 16, padding: 16, alignItems: 'center' }}><Text style={{ color: t.on, fontWeight: '900', fontSize: 16 }}>Analyse match</Text></Pressable>
      </ScrollView>
    </View>
  );
}
