import type { Outcome } from './booking';
import { DAY_MS, type MarketplacePolicy } from './policy';

export type ReviewIneligibility =
  | 'not_completed'
  | 'window_closed'
  | 'already_reviewed'
  | 'self_review';

export interface ReviewCandidate {
  readonly outcome: Outcome;
  readonly endsAt: Date;
  readonly hasReview: boolean;
  /** El cliente tiene el mismo teléfono que el barbero. */
  readonly customerIsBarber: boolean;
}

/** La regla central: solo reseña quien reservó en la app y los dos confirmaron la atención. */
export function reviewEligibility(
  c: ReviewCandidate,
  now: Date,
  policy: MarketplacePolicy,
): { ok: true } | { ok: false; reason: ReviewIneligibility } {
  if (c.customerIsBarber) return { ok: false, reason: 'self_review' };
  if (c.outcome !== 'completed') return { ok: false, reason: 'not_completed' };
  if (c.hasReview) return { ok: false, reason: 'already_reviewed' };
  if (now.getTime() > c.endsAt.getTime() + policy.reviewWindowDays * DAY_MS) {
    return { ok: false, reason: 'window_closed' };
  }
  return { ok: true };
}

export interface PublishedReview {
  readonly customerId: string;
  readonly stars: number;
  readonly createdAt: Date;
}

export interface BarberRating {
  /** Promedio con un decimal, o null si nadie lo ha calificado. */
  readonly average: number | null;
  readonly distinctCustomers: number;
  readonly totalReviews: number;
}

/**
 * Una nota por cliente (la más reciente). Diez reseñas de una misma cuenta
 * falsa valen lo mismo que una; inflarse exige muchos teléfonos verificados.
 */
export function barberRating(reviews: readonly PublishedReview[]): BarberRating {
  const latest = new Map<string, PublishedReview>();
  for (const r of reviews) {
    if (!Number.isInteger(r.stars) || r.stars < 1 || r.stars > 5) {
      throw new RangeError('stars debe ser un entero entre 1 y 5');
    }
    const prev = latest.get(r.customerId);
    if (prev === undefined || r.createdAt.getTime() > prev.createdAt.getTime()) {
      latest.set(r.customerId, r);
    }
  }
  if (latest.size === 0) return { average: null, distinctCustomers: 0, totalReviews: 0 };
  let sum = 0;
  for (const r of latest.values()) sum += r.stars;
  return {
    average: Math.round((sum / latest.size) * 10) / 10,
    distinctCustomers: latest.size,
    totalReviews: reviews.length,
  };
}
