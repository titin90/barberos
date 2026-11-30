import { outcome, strikeFor, type Booking, type Outcome } from '@/lib/domain/booking';
import { DEFAULT_POLICY, HOUR_MS } from '@/lib/domain/policy';
import { strikeStatus, type StrikeStatus } from '@/lib/domain/strikes';
import type { bookings } from '@/lib/db/schema';

type Row = typeof bookings.$inferSelect;

export function toDomain(r: Row): Booking {
  return {
    status: r.status,
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    cancelledLate: r.cancelledLate,
    barberCheck: r.barberCheck,
    customerCheck: r.customerCheck,
  };
}

export function outcomeOf(r: Row, now = new Date()): Outcome {
  return outcome(toDomain(r), now, DEFAULT_POLICY);
}

/** Cuándo se produjo la falta, para la ventana de 90 días. */
function strikeDate(r: Row, o: Outcome): Date {
  if (o === 'cancelled_by_barber' || o === 'cancelled_by_customer') return r.cancelledAt ?? r.startsAt;
  if (o === 'barber_absent') return new Date(r.endsAt.getTime() + DEFAULT_POLICY.barberCheckHours * HOUR_MS);
  return r.endsAt;
}

export function strikesFor(rows: readonly Row[], who: 'barber' | 'customer', now = new Date()): StrikeStatus {
  const dates: Date[] = [];
  for (const r of rows) {
    const o = outcomeOf(r, now);
    if (strikeFor(o, r.cancelledLate) === who) dates.push(strikeDate(r, o));
  }
  return strikeStatus(dates, now, DEFAULT_POLICY);
}
