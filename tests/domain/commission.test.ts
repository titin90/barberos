import { describe, expect, it } from 'vitest';
import { commissionRateBps, isFirstVisit, splitAmount } from '@/lib/domain/commission';
import { DEFAULT_POLICY as P } from '@/lib/domain/policy';

describe('isFirstVisit', () => {
  it('sin historial es primera visita', () => expect(isFirstVisit([])).toBe(true));
  it('las canceladas no cuentan', () =>
    expect(isFirstVisit(['cancelled_by_customer', 'cancelled_by_barber', 'expired'])).toBe(true));
  it('una completada o un no-show ya no es primera', () => {
    expect(isFirstVisit(['completed'])).toBe(false);
    expect(isFirstVisit(['no_show'])).toBe(false);
  });
});

describe('splitAmount', () => {
  it('10% en la primera visita', () => {
    expect(splitAmount(15_000, commissionRateBps(true, P), P)).toEqual({
      platformFeeClp: 1_500, barberNetClp: 13_500, rateBps: 1000,
    });
  });
  it('3% en recurrentes con mínimo de $500', () => {
    expect(splitAmount(15_000, commissionRateBps(false, P), P).platformFeeClp).toBe(500);
    expect(splitAmount(25_000, 300, P).platformFeeClp).toBe(750);
  });
  it('redondea al peso', () => expect(splitAmount(12_345, 1000, P).platformFeeClp).toBe(1_235));
  it('el mínimo no supera el monto', () =>
    expect(splitAmount(300, 300, P)).toEqual({ platformFeeClp: 300, barberNetClp: 0, rateBps: 300 }));
  it('monto cero no cobra comisión', () => expect(splitAmount(0, 1000, P).platformFeeClp).toBe(0));
  it('neto + comisión = monto', () => {
    for (const amount of [1, 499, 500, 9_999, 18_000, 123_457]) {
      const s = splitAmount(amount, 1000, P);
      expect(s.platformFeeClp + s.barberNetClp).toBe(amount);
    }
  });
  it('rechaza decimales y negativos', () => {
    expect(() => splitAmount(100.5, 1000, P)).toThrow(RangeError);
    expect(() => splitAmount(-1, 1000, P)).toThrow(RangeError);
  });
});
