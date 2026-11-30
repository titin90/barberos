/**
 * Parámetros del marketplace. Los valores por defecto son las propuestas de
 * docs/definiciones.md; los porcentajes van en puntos base (1% = 100) para no
 * operar plata con decimales.
 */
export interface MarketplacePolicy {
  readonly commission: {
    readonly firstVisitBps: number;
    readonly repeatBps: number;
    readonly minimumClp: number;
  };
  readonly cancellation: {
    readonly freeCancelHours: number;
    readonly lateCancelRefundBps: number;
  };
  readonly noShow: {
    readonly markWindowHours: number;
    readonly disputeWindowHours: number;
  };
  readonly autoCompleteHours: number;
  readonly reviews: { readonly windowDays: number };
  readonly rewards: {
    readonly creditPerReviewClp: number;
    readonly creditOnlyFirstReviewPerBarber: boolean;
    readonly milestoneEvery: number;
    readonly milestoneCreditClp: number;
  };
  readonly strikes: { readonly windowDays: number; readonly threshold: number };
}

export const DEFAULT_POLICY: MarketplacePolicy = {
  commission: { firstVisitBps: 1000, repeatBps: 300, minimumClp: 500 },
  cancellation: { freeCancelHours: 24, lateCancelRefundBps: 5000 },
  noShow: { markWindowHours: 2, disputeWindowHours: 48 },
  autoCompleteHours: 12,
  reviews: { windowDays: 14 },
  rewards: {
    creditPerReviewClp: 1000,
    creditOnlyFirstReviewPerBarber: true,
    milestoneEvery: 5,
    milestoneCreditClp: 5000,
  },
  strikes: { windowDays: 90, threshold: 3 },
};

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
