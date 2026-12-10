import { useColorScheme } from 'react-native';
import { Risk } from '../engine/types';

const light = {
  dark: false, bg: '#F5F6F8', card: '#FFFFFF', soft: '#EEF0F4', line: '#E4E7EC', text: '#101828', dim: '#667085',
  accent: '#0E9F6E', accentSoft: '#E3F5EC', blue: '#2563EB', low: '#0E9F6E', medium: '#D97706', high: '#DC4A4A', live: '#E5484D',
};
const dark: typeof light = {
  dark: true, bg: '#0D1117', card: '#161B22', soft: '#1F2630', line: '#262E3A', text: '#F2F4F7', dim: '#8B95A5',
  accent: '#2DD4A0', accentSoft: '#12302B', blue: '#6C9BFF', low: '#2DD4A0', medium: '#F5B041', high: '#FF7A7A', live: '#FF6B6B',
};
export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);
export const riskColor = (t: Theme, r: Risk) => (r === 'LOW' ? t.low : r === 'MEDIUM' ? t.medium : t.high);
export const riskLabel = (r: Risk) => (r === 'LOW' ? 'Low risk' : r === 'MEDIUM' ? 'Medium risk' : 'High risk');
export const pct = (p: number) => `${Math.round(p * 100)}%`;
