import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { COMPETITIONS } from '../data/competitions';
import { useApp } from '../state';
import { Card, Chip, Header } from '../ui/kit';
import { useTheme } from '../ui/theme';

export default function Leagues() {
  const t = useTheme();
  const { settings, update, comps, open, mode } = useApp();
  const [q, setQ] = useState('');
  const [region, setRegion] = useState<'All' | 'Europe' | 'Americas'>('All');
  const list = COMPETITIONS.filter((c) => (region === 'All' || c.region === region) && (!q.trim() || (c.name + c.country).toLowerCase().includes(q.trim().toLowerCase())));
  const toggle = (code: string) => update({ leagues: settings.leagues.includes(code) ? settings.leagues.filter((x) => x !== code) : [...settings.leagues, code] });

  return (
    <View style={{ flex: 1 }}>
      <Header title="📊  Leagues" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
        <TextInput value={q} onChangeText={setQ} placeholder="🔍  Search leagues…" placeholderTextColor={t.dim} style={{ color: t.text, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 }} />
        <View style={{ flexDirection: 'row', marginBottom: 12 }}>
          {(['All', 'Europe', 'Americas'] as const).map((r) => <Chip key={r} label={r} on={region === r} onPress={() => setRegion(r)} />)}
        </View>
        {mode === 'demo' && <Text style={{ color: t.medium, marginBottom: 10 }}>Add your football-data.org token in Settings to load these leagues.</Text>}
        {list.map((c) => {
          const on = settings.leagues.includes(c.code), d = comps[c.code];
          return (
            <Card key={c.code} onPress={() => open({ name: 'league', code: c.code })} style={{ marginBottom: 10, paddingVertical: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ fontSize: 30, width: 44 }}>{c.flag}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>{c.name}</Text>
                  <Text style={{ color: t.dim, fontSize: 13 }}>{c.country}{on ? (d ? ` · ${d.fixtures.length} upcoming` : ' · loading…') : ''}</Text>
                </View>
                <Pressable onPress={() => toggle(c.code)} hitSlop={10} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: on ? t.accentSoft : t.soft, borderWidth: 1, borderColor: on ? t.accent : t.line }}>
                  <Text style={{ color: on ? t.accent : t.dim, fontWeight: '800' }}>{on ? '✓ Following' : '+ Follow'}</Text>
                </Pressable>
              </View>
            </Card>
          );
        })}
        {list.length === 0 && <Text style={{ color: t.dim, textAlign: 'center' }}>No leagues match your search.</Text>}
        <Card style={{ marginTop: 8 }}>
          <Text style={{ color: t.text, fontWeight: '800' }}>Where are Africa and Asia?</Text>
          <Text style={{ color: t.dim, marginTop: 4 }}>The free football-data.org plan covers these {COMPETITIONS.length} competitions only. African and Asian leagues need a paid data source. Followed leagues feed Daily and Top Picks.</Text>
        </Card>
      </ScrollView>
    </View>
  );
}
