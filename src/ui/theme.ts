import { Risk } from '../engine/types';
export const C = {
  bg: '#0B1220', card: '#131C2E', card2: '#1A2540', line: '#243152', text: '#EAF0FF', dim: '#8FA0C4',
  accent: '#3DDC97', low: '#3DDC97', medium: '#F5B83D', high: '#FF6B6B', blue: '#5B8CFF',
};
export const riskColor = (r: Risk) => (r === 'LOW' ? C.low : r === 'MEDIUM' ? C.medium : C.high);
export const riskLabel = (r: Risk) => (r === 'LOW' ? 'Low risk' : r === 'MEDIUM' ? 'Medium risk' : 'High risk');
export const pct = (p: number) => `${Math.round(p * 100)}%`;
