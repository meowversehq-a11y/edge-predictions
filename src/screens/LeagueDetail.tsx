import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { compOf } from '../data/competitions';
import { topRows } from '../engine/picks';
import { useApp } from '../state';
import { Chip, Empty, Header, MatchRow, NONE, PredictionCard, TeamBadge } from '../ui/kit';
import { useTheme } from '../ui/theme';

export default function LeagueDetail({ code }: { code: string }) {
  const t = useTheme();
  const { comps, upcoming, preds, itemsOf, settings, update, open, back } = useApp();
  const c = compOf(code), d = comps[code], on = settings.leagues.includes(code);
  const fx = upcoming.filter((f) => f.leagueKey === code);
  const top = topRows(itemsOf(fx), 'all').slice(0, 3);
  const recent = d ? [...d.matches].sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, 8) : [];
  return (
    <View style={{ flex: 1 }}>
      <Header title={`${c?.flag ?? ''} ${c?.name ?? code}`} onBack={back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }}>
        <View style={{ flexDirection: 'row', marginBottom: 14 }}>
          <Chip label={on ? '✓ Following' : '+ Follow'} on={on} onPress={() => update({ leagues: on ? settings.leagues.filter((x) => x !== code) : [...settings.leagues, code] })} />
        </View>
        {!on && <Empty text="Follow this league to load its matches and predictions." />}
        {on && !d && <Empty text="Loading…" />}
        {top.length > 0 && <Text style={{ color: t.text, fontWeight: '900', fontSize: 17, marginBottom: 8 }}>Best picks here</Text>}
        {top.map((r) => <PredictionCard key={r.f.id} row={r} onPress={() => open({ name: 'match', f: r.f })} />)}
        {on && d && top.length === 0 && <Empty text={NONE} />}
        {fx.length > 0 && <Text style={{ color: t.text, fontWeight: '900', fontSize: 17, marginVertical: 8 }}>Upcoming matches</Text>}
        {fx.map((f) => <MatchRow key={f.id} f={f} p={preds.get(f.id)?.enoughData ? preds.get(f.id) : undefined} onPress={() => open({ name: 'match', f })} />)}
        {recent.length > 0 && <Text style={{ color: t.text, fontWeight: '900', fontSize: 17, marginVertical: 8 }}>Recent results</Text>}
        {recent.map((m) => (
          <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: t.line }}>
            <Text numberOfLines={1} style={{ flex: 1, color: t.text }}>{m.home}</Text>
            <Text style={{ color: t.text, fontWeight: '900', marginHorizontal: 10 }}>{m.hg} – {m.ag}</Text>
            <Text numberOfLines={1} style={{ flex: 1, color: t.text, textAlign: 'right' }}>{m.away}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
