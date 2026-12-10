import AsyncStorage from '@react-native-async-storage/async-storage';
export type Settings = { token: string; comp: string };
const KEY = 'edge:settings:v1';
export async function loadSettings(): Promise<Settings> {
  try { const r = await AsyncStorage.getItem(KEY); if (r) return { token: '', comp: 'PL', ...JSON.parse(r) }; } catch {}
  return { token: '', comp: 'PL' };
}
export const saveSettings = (s: Settings) => AsyncStorage.setItem(KEY, JSON.stringify(s));
