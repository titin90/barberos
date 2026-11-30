import { assertClp } from './money';
import type { MarketplacePolicy } from './policy';

export interface ReviewRewardInput {
  /** Reseñas publicadas por el cliente antes de esta, con cualquier barbero. */
  readonly priorReviewCount: number;
  readonly isFirstReviewForBarber: boolean;
}

export interface ReviewReward {
  readonly creditClp: number;
  readonly milestoneReached: boolean;
}

export function rewardForReview(input: ReviewRewardInput, policy: MarketplacePolicy): ReviewReward {
  const r = policy.rewards;
  const base =
    r.creditOnlyFirstReviewPerBarber && !input.isFirstReviewForBarber ? 0 : r.creditPerReviewClp;
  const ordinal = input.priorReviewCount + 1;
  const milestoneReached = r.milestoneEvery > 0 && ordinal % r.milestoneEvery === 0;
  return { creditClp: base + (milestoneReached ? r.milestoneCreditClp : 0), milestoneReached };
}

export interface CreditApplication {
  readonly chargedClp: number;
  readonly creditUsedClp: number;
  readonly platformFeeClp: number;
  readonly barberNetClp: number;
}

/**
 * El crédito lo financia la plataforma y en un pago dividido solo puede salir
 * de su propia comisión: más allá de eso le estaría bajando el neto al barbero.
 * Lo que no alcanza a usarse queda para la próxima reserva.
 */
export function applyCredit(
  priceClp: number,
  platformFeeClp: number,
  availableCreditClp: number,
): CreditApplication {
  assertClp(priceClp, 'priceClp');
  assertClp(platformFeeClp, 'platformFeeClp');
  assertClp(availableCreditClp, 'availableCreditClp');
  if (platformFeeClp > priceClp) throw new RangeError('la comisión no puede superar el precio');
  const used = Math.min(availableCreditClp, platformFeeClp);
  return {
    chargedClp: priceClp - used,
    creditUsedClp: used,
    platformFeeClp: platformFeeClp - used,
    barberNetClp: priceClp - platformFeeClp,
  };
}
