import AsyncStorage from '@react-native-async-storage/async-storage';
// afKey is the user's own API-Football key. It is typed in Settings and stored on the phone only, never in the source code.
export type Settings = { token: string; comp: string; afKey: string; budget: number; afLimited?: boolean };
const KEY = 'edge:settings:v1';
const DEFAULTS: Settings = { token: '', comp: 'PL', afKey: '', budget: 12, afLimited: false };
export async function loadSettings(): Promise<Settings> {
  try { const r = await AsyncStorage.getItem(KEY); if (r) return { ...DEFAULTS, ...JSON.parse(r) }; } catch {}
  return DEFAULTS;
}
export const saveSettings = (s: Settings) => AsyncStorage.setItem(KEY, JSON.stringify(s));
