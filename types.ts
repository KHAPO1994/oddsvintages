
export enum Sport {
  SOCCER = 'Soccer',
  BASKETBALL = 'Basketball',
  TENNIS = 'Tennis',
  ESPORTS = 'Esports'
}

export enum MarketType {
  MONEYLINE = 'Moneyline', // 1X2 or Head to Head
  SPREAD = 'Spread',
  OVER_UNDER = 'Over/Under'
}

export interface BookmakerOdd {
  bookmakerId: string;
  bookmakerName: string;
  values: number[]; // e.g., [2.50, 3.20, 2.80] for 1X2
  history?: number[][]; // Array of past values arrays for trend visualization
  url: string;
  isBest?: boolean; // UI helper
}

export interface Match {
  id: string;
  sport: Sport;
  league: string;
  homeTeam: string;
  awayTeam: string;
  startTime: string;
  isLive: boolean;
  score?: string; // e.g. "2-1"
  minute?: string; // e.g. "76'"
  odds: {
    marketType: MarketType;
    outcomes: string[]; // e.g., ["Home", "Draw", "Away"]
    bookmakers: BookmakerOdd[];
  }[];
  hasActiveArb?: boolean;
}

export interface AIAnalysis {
  matchId: string;
  arbitrageFound: boolean;
  valueBets: string[];
  summary: string;
}

export interface BrowserWindow {
  id: string;
  url: string;
  title: string;
  position: { x: number; y: number };
  zIndex: number;
  isMinimized: boolean;
}

export interface ArbitrageLeg {
  selection: string;
  bookmaker: string;
  odds: number;
  url: string;
  stake: number;
}

export enum BetStatus {
  PENDING = 'Pending',
  WON = 'Won',
  LOST = 'Lost'
}

export interface AIStats {
  level: number;
  experience: number;
  matchesAnalyzed: number;
  totalBets: number;
  wins: number;
  losses: number;
  profit: number;
  walletBalance: number;
  totalWithdrawn: number;
  withdrawalThreshold: number;
  lastTrainingDate: number;
  strategyVersion: string;
  lastSaveTime: number;
}

export interface Bet {
  id: string;
  matchId: string;
  selection: string;
  odds: number;
  bookmaker: string;
  timestamp: number;
  stake: number;
  potentialReturn: number;
  autoPlaced: boolean;
  status: BetStatus;
  isArbitrage?: boolean;
  legs?: ArbitrageLeg[];
  resultTimestamp?: number;
}
