import React from 'react';
import { ActivityIndicator, Platform, Pressable, StatusBar, Text, View } from 'react-native';
import Builder from './src/screens/Builder';
import Daily from './src/screens/Daily';
import Home from './src/screens/Home';
import Intro from './src/screens/Intro';
import Leagues from './src/screens/Leagues';
import LeagueDetail from './src/screens/LeagueDetail';
import Live from './src/screens/Live';
import Manual from './src/screens/Manual';
import Match from './src/screens/Match';
import Performance from './src/screens/Performance';
import Settings from './src/screens/Settings';
import TopPicks from './src/screens/TopPicks';
import { AppProvider, Tab, useApp } from './src/state';
import { useTheme } from './src/ui/theme';

const TOP = Platform.OS === 'ios' ? 56 : (StatusBar.currentHeight ?? 24) + 8;
const BOTTOM = Platform.OS === 'ios' ? 24 : 26;
const TABS: { k: Tab; icon: string; label: string }[] = [
  { k: 'home', icon: '🏠', label: 'Home' }, { k: 'daily', icon: '📅', label: 'Daily' }, { k: 'picks', icon: '⭐', label: 'Top Picks' },
  { k: 'leagues', icon: '🌍', label: 'Leagues' }, { k: 'results', icon: '📈', label: 'Results' },
];

function Shell() {
  const t = useTheme();
  const { ready, settings, tab, setTab, stack } = useApp();
  if (!ready) return <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center' }}><ActivityIndicator color={t.accent} /></View>;
  if (!settings.seenIntro) return <View style={{ flex: 1, backgroundColor: t.bg }}><StatusBar barStyle="light-content" /><Intro /></View>;

  const top = stack[stack.length - 1];
  const screen = top ? (
    top.name === 'match' ? <Match key={top.f.id + stack.length} f={top.f} manual={top.manual} />
    : top.name === 'builder' ? <Builder /> : top.name === 'manual' ? <Manual /> : top.name === 'settings' ? <Settings />
    : top.name === 'live' ? <Live /> : <LeagueDetail code={top.code} />
  ) : tab === 'home' ? <Home /> : tab === 'daily' ? <Daily /> : tab === 'picks' ? <TopPicks /> : tab === 'leagues' ? <Leagues /> : <Performance />;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: TOP }}>
      <StatusBar barStyle={t.dark ? 'light-content' : 'dark-content'} />
      <View style={{ flex: 1 }}>{screen}</View>
      <View style={{ flexDirection: 'row', backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.line, paddingTop: 8, paddingBottom: BOTTOM }}>
        {TABS.map(({ k, icon, label }) => {
          const on = tab === k && !top;
          return (
            <Pressable key={k} onPress={() => setTab(k)} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ fontSize: 20, opacity: on ? 1 : 0.55 }}>{icon}</Text>
              <Text style={{ color: on ? t.accent : t.dim, fontWeight: on ? '900' : '600', fontSize: 11, marginTop: 2 }}>{label}</Text>
              <View style={{ height: 3, width: 20, borderRadius: 2, marginTop: 4, backgroundColor: on ? t.accent : 'transparent' }} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>;
}
