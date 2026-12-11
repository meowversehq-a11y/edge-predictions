import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { Risk } from '../engine/types';

const dark = {
  dark: true, bg: '#071225', card: '#0E1D3A', card2: '#13264B', soft: '#182B52', line: '#223A66', text: '#F1F5FF', dim: '#8EA2C8',
  accent: '#2EE59D', accentSoft: 'rgba(46,229,157,0.14)', on: '#05241A', blue: '#4DA3FF', low: '#2EE59D', medium: '#FFC53D', high: '#FF5D73', live: '#FF4D5E',
};
const light: typeof dark = {
  dark: false, bg: '#F2F6FC', card: '#FFFFFF', card2: '#F7FAFF', soft: '#E8EFFA', line: '#D9E3F2', text: '#0B1A33', dim: '#5F7194',
  accent: '#0FA968', accentSoft: 'rgba(15,169,104,0.12)', on: '#FFFFFF', blue: '#2563EB', low: '#0FA968', medium: '#D98A00', high: '#E0455A', live: '#E5484D',
};
export type Theme = typeof dark;
const Ctx = createContext<Theme>(dark);

export function ThemeProvider({ mode, children }: { mode: 'dark' | 'light' | 'auto'; children: React.ReactNode }) {
  const sys = useColorScheme();
  const t = mode === 'auto' ? (sys === 'light' ? light : dark) : mode === 'light' ? light : dark;
  return <Ctx.Provider value={t}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);
export const riskColor = (t: Theme, r: Risk) => (r === 'LOW' ? t.low : r === 'MEDIUM' ? t.medium : t.high);
export const riskLabel = (r: Risk) => (r === 'LOW' ? 'Low Risk' : r === 'MEDIUM' ? 'Medium Risk' : 'High Risk');
export const pct = (p: number) => `${Math.round(p * 100)}%`;
