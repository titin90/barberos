import { describe, expect, it } from 'vitest';
import { barberRating, reviewEligibility, type ReviewCandidate } from '@/lib/domain/reviews';
import { DAY_MS, DEFAULT_POLICY as P } from '@/lib/domain/policy';

const END = new Date('2026-12-10T16:00:00Z');
const base: ReviewCandidate = { outcome: 'completed', endsAt: END, hasReview: false, customerIsBarber: false };
const after = (days: number) => new Date(END.getTime() + days * DAY_MS);

describe('reviewEligibility', () => {
  it('cita confirmada por los dos: puede reseñar', () =>
    expect(reviewEligibility(base, after(1), P)).toEqual({ ok: true }));
  it.each(['pending', 'cancelled_by_customer', 'cancelled_by_barber', 'no_show', 'barber_absent', 'disputed', 'unconfirmed', 'unmarked'] as const)(
    '%s no habilita reseña', (outcome) =>
      expect(reviewEligibility({ ...base, outcome }, after(1), P)).toEqual({ ok: false, reason: 'not_completed' }));
  it('una sola por reserva', () =>
    expect(reviewEligibility({ ...base, hasReview: true }, after(1), P)).toEqual({ ok: false, reason: 'already_reviewed' }));
  it('vence a los 14 días', () => {
    expect(reviewEligibility(base, after(14), P).ok).toBe(true);
    expect(reviewEligibility(base, after(14.01), P)).toEqual({ ok: false, reason: 'window_closed' });
  });
  it('el barbero no se reseña a sí mismo', () =>
    expect(reviewEligibility({ ...base, customerIsBarber: true }, after(1), P)).toEqual({ ok: false, reason: 'self_review' }));
});

describe('barberRating', () => {
  const r = (customerId: string, stars: number, day: number) => ({ customerId, stars, createdAt: after(day) });

  it('sin reseñas no hay nota', () =>
    expect(barberRating([])).toEqual({ average: null, distinctCustomers: 0, totalReviews: 0 }));
  it('una nota por cliente, la más reciente', () => {
    const rating = barberRating([r('a', 5, 1), r('a', 5, 2), r('a', 5, 3), r('b', 3, 1), r('b', 4, 5)]);
    expect(rating).toEqual({ average: 4.5, distinctCustomers: 2, totalReviews: 5 });
  });
  it('diez reseñas propias no pesan más que una', () => {
    const farm = Array.from({ length: 10 }, (_, i) => r('fake', 5, i));
    expect(barberRating([...farm, r('x', 1, 0), r('y', 1, 0)]).average).toBe(2.3);
  });
  it('rechaza estrellas inválidas', () => expect(() => barberRating([r('a', 6, 1)])).toThrow(RangeError));
});
