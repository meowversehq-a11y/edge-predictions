import React from 'react';
import { Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { RISK_CONFIG } from '../engine/risk';
import { useApp } from '../state';
import { Accordion, Card, Chip, Header, KV } from '../ui/kit';
import { pct, useTheme } from '../ui/theme';

export default function Settings() {
  const t = useTheme();
  const { settings, update, mode, comps, err, loadedAt, back, reload, resetRecs, setTab } = useApp();
  const loaded = Object.keys(comps).length;
  const status = mode === 'demo' ? { text: 'Demo mode (simulated)', c: t.medium } : err ? { text: err, c: t.high } : loaded ? { text: 'Connected', c: t.low } : { text: 'Connecting…', c: t.dim };
  return (
    <View style={{ flex: 1 }}>
      <Header title="⚙️  Settings" onBack={back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={{ color: t.text, fontWeight: '800', marginBottom: 10 }}>Appearance</Text>
          <View style={{ flexDirection: 'row' }}>{(['dark', 'light', 'auto'] as const).map((m) => <Chip key={m} label={m === 'dark' ? '🌙 Dark' : m === 'light' ? '☀️ Light' : 'Auto'} on={settings.theme === m} onPress={() => update({ theme: m })} />)}</View>
        </Card>
        <Card>
          <Text style={{ color: t.text, fontWeight: '800' }}>Data connection</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: status.c, marginRight: 8 }} />
            <Text style={{ color: status.c, fontWeight: '800', flex: 1 }}>{status.text}</Text>
          </View>
          {mode === 'fd' && <KV k="Leagues loaded" v={`${loaded} of ${settings.leagues.length}`} />}
          {loadedAt && mode === 'fd' && <KV k="Oldest data" v={new Date(loadedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} />}
          <Text style={{ color: t.dim, marginVertical: 8 }}>football-data.org token. The free plan allows 10 requests a minute, and it stays on this phone.</Text>
          <TextInput value={settings.token} onChangeText={(x) => update({ token: x.trim() })} placeholder="Paste your token" placeholderTextColor={t.dim} autoCapitalize="none" autoCorrect={false} style={{ color: t.text, backgroundColor: t.soft, borderRadius: 12, padding: 12 }} />
          <View style={{ flexDirection: 'row', marginTop: 14 }}>
            <Pressable onPress={() => Linking.openURL('https://www.football-data.org/client/register')} style={{ marginRight: 20 }}><Text style={{ color: t.accent, fontWeight: '800' }}>Get a free token ›</Text></Pressable>
            {mode === 'fd' && <Pressable onPress={() => reload(true)}><Text style={{ color: t.accent, fontWeight: '800' }}>Refresh data ›</Text></Pressable>}
          </View>
        </Card>
        <Card onPress={() => setTab('leagues')}><Text style={{ color: t.text, fontWeight: '800' }}>Followed leagues: {settings.leagues.length}</Text><Text style={{ color: t.dim, marginTop: 2 }}>Choose which leagues feed Daily and Top Picks ›</Text></Card>

        <Accordion title="How risk and Top Picks are decided">
          <Text style={{ color: t.dim }}>Low risk: probability {pct(RISK_CONFIG.lowProb)}+ and data confidence {RISK_CONFIG.lowConf}%+. Medium: {pct(RISK_CONFIG.midProb)}+ and {RISK_CONFIG.midConf}%+. Everything else is High, and correct-score picks are always High.</Text>
          <Text style={{ color: t.dim, marginTop: 8 }}>Probability is the chance the outcome happens. Model confidence is how much match data backs the estimate. A 75% pick built from 6 matches is not low risk.</Text>
          <Text style={{ color: t.dim, marginTop: 8 }}>Top Picks rank probability × data-confidence factor × market reliability, one pick per match, with a floor of {pct(RISK_CONFIG.topMinProb)} probability and {RISK_CONFIG.topMinConf}% confidence.</Text>
        </Accordion>
        <Accordion title="How predictions work">
          <Text style={{ color: t.dim }}>Each team gets attack and defence ratings from this and last season's results, with recent games counting more. A Poisson model turns those into expected goals, then probabilities for the result, both teams to score, over/under lines and scorelines. A team needs at least {RISK_CONFIG.minSample} matches to get a prediction. Injuries, suspensions and line-ups are not used unless you switch them on in a match's Odds tab.</Text>
        </Accordion>
        <Accordion title="Help & support">
          <Text style={{ color: t.dim }}>• Daily: pick a day, see predictions grouped by risk.{'\n'}• Top Picks: the strongest selections for today, tomorrow or the next 3 days.{'\n'}• Leagues: follow leagues to load them.{'\n'}• Results: saved predictions scored against real results, plus a 30-day replay.{'\n'}• Add Match Data: type numbers from any website to get a full analysis.{'\n'}• Nothing loading? Check the token and your connection, then pull down to refresh.</Text>
        </Accordion>
        <Accordion title="Privacy">
          <Text style={{ color: t.dim }}>Your token and saved predictions stay on this phone. The only network requests go to football-data.org to fetch matches. No account, no tracking.</Text>
        </Accordion>
        <Card><KV k="Version" v="1.1.0" /><KV k="Model" v="poisson-dc-1.0" /></Card>
        <Pressable onPress={resetRecs}><Text style={{ color: t.high, textAlign: 'center', fontWeight: '700', marginVertical: 8 }}>Clear saved prediction history</Text></Pressable>
        <Text style={{ color: t.dim, fontSize: 12, textAlign: 'center' }}>Predictions are estimates, not guarantees. For information and entertainment only.</Text>
      </ScrollView>
    </View>
  );
}
