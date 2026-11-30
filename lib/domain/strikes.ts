import { DAY_MS, type MarketplacePolicy } from './policy';

export interface StrikeStatus {
  readonly recentStrikes: number;
  /** Baja en el ranking y pierde el sello hasta la próxima revisión. */
  readonly penalized: boolean;
}

export function strikeStatus(
  strikeDates: readonly Date[],
  now: Date,
  policy: MarketplacePolicy,
): StrikeStatus {
  const since = now.getTime() - policy.strikes.windowDays * DAY_MS;
  const recent = strikeDates.filter((d) => d.getTime() > since && d.getTime() <= now.getTime()).length;
  return { recentStrikes: recent, penalized: recent >= policy.strikes.threshold };
}
