import { describe, expect, it } from 'vitest';
import { applyCredit, rewardForReview } from '@/lib/domain/rewards';
import { DEFAULT_POLICY as P } from '@/lib/domain/policy';

describe('rewardForReview', () => {
  it('primera reseña a un barbero da crédito', () =>
    expect(rewardForReview({ priorReviewCount: 0, isFirstReviewForBarber: true }, P)).toEqual({ creditClp: 1_000, milestoneReached: false }));
  it('repetir barbero no da crédito base', () =>
    expect(rewardForReview({ priorReviewCount: 1, isFirstReviewForBarber: false }, P).creditClp).toBe(0));
  it('la quinta, la décima... dan el premio', () => {
    expect(rewardForReview({ priorReviewCount: 4, isFirstReviewForBarber: false }, P)).toEqual({ creditClp: 5_000, milestoneReached: true });
    expect(rewardForReview({ priorReviewCount: 9, isFirstReviewForBarber: true }, P)).toEqual({ creditClp: 6_000, milestoneReached: true });
    expect(rewardForReview({ priorReviewCount: 5, isFirstReviewForBarber: false }, P).milestoneReached).toBe(false);
  });
  it('con la regla apagada, toda reseña da crédito', () => {
    const open = { ...P, rewards: { ...P.rewards, creditOnlyFirstReviewPerBarber: false } };
    expect(rewardForReview({ priorReviewCount: 1, isFirstReviewForBarber: false }, open).creditClp).toBe(1_000);
  });
});

describe('applyCredit', () => {
  it('el crédito sale de la comisión, nunca del neto del barbero', () =>
    expect(applyCredit(16_000, 1_600, 5_000)).toEqual({ chargedClp: 14_400, creditUsedClp: 1_600, platformFeeClp: 0, barberNetClp: 14_400 }));
  it('si alcanza, se usa entero', () =>
    expect(applyCredit(16_000, 1_600, 1_000)).toEqual({ chargedClp: 15_000, creditUsedClp: 1_000, platformFeeClp: 600, barberNetClp: 14_400 }));
  it('sin crédito no cambia nada', () =>
    expect(applyCredit(16_000, 500, 0)).toEqual({ chargedClp: 16_000, creditUsedClp: 0, platformFeeClp: 500, barberNetClp: 15_500 }));
  it('rechaza comisión mayor al precio', () => expect(() => applyCredit(100, 200, 0)).toThrow(RangeError));
});
