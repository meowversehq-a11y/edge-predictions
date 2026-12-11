export type Comp = { code: string; name: string; country: string; region: 'Europe' | 'Americas'; flag: string };
export const COMPETITIONS: Comp[] = [
  { code: 'PL', name: 'Premier League', country: 'England', region: 'Europe', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { code: 'PD', name: 'La Liga', country: 'Spain', region: 'Europe', flag: '🇪🇸' },
  { code: 'SA', name: 'Serie A', country: 'Italy', region: 'Europe', flag: '🇮🇹' },
  { code: 'BL1', name: 'Bundesliga', country: 'Germany', region: 'Europe', flag: '🇩🇪' },
  { code: 'FL1', name: 'Ligue 1', country: 'France', region: 'Europe', flag: '🇫🇷' },
  { code: 'CL', name: 'Champions League', country: 'Europe', region: 'Europe', flag: '🇪🇺' },
  { code: 'DED', name: 'Eredivisie', country: 'Netherlands', region: 'Europe', flag: '🇳🇱' },
  { code: 'PPL', name: 'Primeira Liga', country: 'Portugal', region: 'Europe', flag: '🇵🇹' },
  { code: 'ELC', name: 'Championship', country: 'England', region: 'Europe', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { code: 'BSA', name: 'Brasileirão', country: 'Brazil', region: 'Americas', flag: '🇧🇷' },
];
export const DEFAULT_LEAGUES = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'CL'];
export const compOf = (code: string) => COMPETITIONS.find((c) => c.code === code);
