export type Match = {
  id: string;
  date: string; // ISO
  home: string;
  away: string;
  hg: number;
  ag: number;
};

export type Fixture = {
  id: string;
  date: string;
  home: string;
  away: string;
  matchday?: number;
  leagueKey?: string; // which fitted league model this fixture belongs to
  league?: string;
  country?: string;
  leagueLogo?: string;
  homeLogo?: string;
  awayLogo?: string;
};

export type TeamRating = {
  team: string;
  att: number; // 1 = league average, >1 scores more
  def: number; // 1 = league average, >1 concedes more
  played: number;
};

export type League = {
  homeAvg: number;
  awayAvg: number;
  ratings: Record<string, TeamRating>;
  matches: Match[];
  fittedAt: string;
};

export type Risk = 'LOW' | 'MEDIUM' | 'HIGH';

export type Pick = {
  market: string; // e.g. "Both teams to score"
  selection: string; // e.g. "Yes"
  prob: number; // 0..1
  fairOdds: number;
  risk: Risk;
};

export type Adjustments = {
  homeAttackerOut?: boolean;
  homeDefenderOut?: boolean;
  awayAttackerOut?: boolean;
  awayDefenderOut?: boolean;
};

export type TeamProfile = {
  team: string;
  played: number;
  formLast5: string; // e.g. "WWDLW"
  formLast10: string;
  pointsLast5: number;
  pointsLast10: number;
  gfPerGame: number;
  gaPerGame: number;
  homePpg: number;
  awayPpg: number;
  cleanSheetPct: number;
  failedToScorePct: number;
  bttsPct: number;
  over25Pct: number;
  attack: number;
  defence: number;
  strengths: string[];
  weaknesses: string[];
};

export type Prediction = {
  home: string;
  away: string;
  homeXg: number;
  awayXg: number;
  totalXg: number;
  p1: number;
  pX: number;
  p2: number;
  bttsYes: number;
  over: Record<string, number>; // "0.5".."4.5"
  doubleChance: { x1: number; x12: number; x2: number };
  drawNoBet: { home: number; away: number };
  topScores: { score: string; prob: number }[];
  mostLikely: string;
  confidence: number; // 0..100 how much data backs this
  confidenceLabel: 'Low' | 'Medium' | 'High';
  enoughData: boolean; // false when either team has too few matches to predict responsibly
  picks: Pick[];
  safest: Pick | null;
  balanced: Pick | null;
  bold: Pick | null;
  homeProfile: TeamProfile;
  awayProfile: TeamProfile;
  h2h: { played: number; homeWins: number; draws: number; awayWins: number; avgGoals: number };
};

export type LiveMatch = {
  id: string;
  date: string;
  home: string;
  away: string;
  hg: number;
  ag: number;
  minute: number; // approximate if the API does not give it
  status: 'IN_PLAY' | 'PAUSED';
  leagueKey?: string;
  league?: string;
};

export type LivePrediction = {
  p1: number;
  pX: number;
  p2: number;
  bttsYes: number;
  over: Record<string, number>;
  mostLikelyFinal: string;
};
