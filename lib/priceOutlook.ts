/**
 * Odds that an event's lowest price drops to a target before the event.
 *
 * Built only from prices we recorded for that same event: we measure how much
 * the price moves per day, then use the standard "does a random walk touch this
 * level" formula. It assumes no overall upward or downward trend, so it is an
 * estimate and the UI says so. Below MIN_DAYS of prices we give no odds at all.
 */
export interface PricePoint { at: string; price: number }

export const MIN_DAYS = 7;
const DAY = 86_400_000;

/** Typical daily price move (as a log return), or null without enough history. */
export function dailyMove(points: PricePoint[]): number | null {
  if (points.length < MIN_DAYS) return null;
  let sum = 0;
  for (let i = 1; i < points.length; i++) {
    const days = Math.max(0.5, (Date.parse(points[i].at) - Date.parse(points[i - 1].at)) / DAY);
    sum += Math.log(points[i].price / points[i - 1].price) ** 2 / days;
  }
  return Math.sqrt(sum / (points.length - 1));
}

/** Standard normal CDF (Abramowitz & Stegun 26.2.17). */
function cdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail =
    (Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)) *
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}

/** Chance (0 to 1) of seeing `target` or less within `daysLeft`, checking once a day. */
export function chanceOfReaching(target: number, current: number, move: number, daysLeft: number): number {
  if (target >= current) return 1;
  if (move <= 0 || daysLeft <= 0) return 0;
  // 0.5826: correction for checking daily instead of continuously
  const distance = Math.log(current / target) + 0.5826 * move;
  return Math.min(1, 2 * cdf(-distance / (move * Math.sqrt(daysLeft))));
}

/** The target with the best average payoff: savings multiplied by the chance of getting them. */
export function recommendedTarget(current: number, move: number, daysLeft: number, lowest: number): number | null {
  let best: number | null = null;
  let bestValue = 0;
  for (let t = lowest; t < current; t++) {
    const value = (current - t) * chanceOfReaching(t, current, move, daysLeft);
    if (value > bestValue) { bestValue = value; best = t; }
  }
  return best;
}
