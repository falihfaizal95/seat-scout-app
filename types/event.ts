export type Sport =
  | "NFL"
  | "NBA"
  | "MLB"
  | "NHL"
  | "MLS"
  | "NCAAF"
  | "NCAAB"
  | "UFC"
  | "Boxing"
  | "Tennis"
  | "Golf"
  | "Other";

export const SPORTS: Sport[] = [
  "NFL", "NBA", "MLB", "NHL", "MLS", "NCAAF", "NCAAB", "UFC", "Boxing", "Tennis", "Golf", "Other",
];

export const SPORT_EMOJIS: Record<Sport, string> = {
  NFL: "🏈", NBA: "🏀", MLB: "⚾", NHL: "🏒", MLS: "⚽",
  NCAAF: "🏈", NCAAB: "🏀", UFC: "🥊", Boxing: "🥊", Tennis: "🎾", Golf: "⛳", Other: "🎟️",
};

export interface NormalizedEvent {
  id: string;
  name: string;
  sport: Sport | string;
  segment?: string;
  league?: string;
  homeTeam?: string;
  awayTeam?: string;
  homeTeamLogo?: string;
  awayTeamLogo?: string;
  venue: string;
  city: string;
  state?: string;
  country: string;
  eventDate: string;
  /** The date is known but the start time isn't; don't show eventDate's time. */
  timeTBD?: boolean;
  imageUrl?: string;
  lowestPrice?: number;
  averagePrice?: number;
  /** Everyone on the bill, so a search for a festival act finds the festival. */
  performers?: string[];
  url?: string;
  source: string;
  externalIds: Record<string, string>;
}

export interface EventSearchParams {
  query: string;
  sport?: string;
  dateFrom?: string;
  dateTo?: string;
  city?: string;
  limit?: number;
}
