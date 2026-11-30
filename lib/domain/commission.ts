import { applyBps, assertClp } from './money';
import type { MarketplacePolicy } from './policy';

export interface CommissionSplit {
  readonly platformFeeClp: number;
  readonly barberNetClp: number;
  readonly rateBps: number;
}

/**
 * Es primera visita si el cliente nunca completó una reserva con ese barbero.
 * Las canceladas no cuentan: el cliente todavía no lo conoce.
 */
export function isFirstVisit(priorStatusesWithBarber: readonly string[]): boolean {
  return !priorStatusesWithBarber.some((s) => s === 'completed' || s === 'no_show');
}

export function commissionRateBps(firstVisit: boolean, policy: MarketplacePolicy): number {
  return firstVisit ? policy.commission.firstVisitBps : policy.commission.repeatBps;
}

/** Comisión sobre un monto cobrado. El mínimo nunca supera el monto. */
export function splitAmount(
  amountClp: number,
  rateBps: number,
  policy: MarketplacePolicy,
): CommissionSplit {
  assertClp(amountClp);
  if (amountClp === 0) return { platformFeeClp: 0, barberNetClp: 0, rateBps };
  const fee = Math.min(amountClp, Math.max(policy.commission.minimumClp, applyBps(amountClp, rateBps)));
  return { platformFeeClp: fee, barberNetClp: amountClp - fee, rateBps };
}
