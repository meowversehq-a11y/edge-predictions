import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_LEAGUES } from './competitions';

export type Settings = { token: string; leagues: string[]; theme: 'dark' | 'light' | 'auto'; seenIntro: boolean };
const KEY = 'edge:settings:v2';
const DEFAULTS: Settings = { token: '', leagues: DEFAULT_LEAGUES, theme: 'dark', seenIntro: false };

export async function loadSettings(): Promise<Settings> {
  try {
    const r = await AsyncStorage.getItem(KEY);
    if (r) return { ...DEFAULTS, ...JSON.parse(r) };
    const old = await AsyncStorage.getItem('edge:settings:v1'); // keep the token from the first version
    if (old) return { ...DEFAULTS, token: JSON.parse(old).token ?? '' };
  } catch {}
  return DEFAULTS;
}
export const saveSettings = (s: Settings) => AsyncStorage.setItem(KEY, JSON.stringify(s));
