import { applyBps, assertClp } from './money';
import { splitAmount } from './commission';
import { HOUR_MS, type MarketplacePolicy } from './policy';

export type BookingStatus =
  | 'pending_payment'
  | 'expired'
  | 'confirmed'
  | 'completed'
  | 'cancelled_by_customer'
  | 'cancelled_by_barber'
  | 'no_show'
  | 'disputed';

export interface Booking {
  readonly status: BookingStatus;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly priceClp: number;
  /** Se fija al crear la reserva: es el marketplace_fee que viaja en el pago. */
  readonly rateBps: number;
  readonly cancelledLate: boolean;
  readonly noShowMarkedAt: Date | null;
  readonly disputeResolved: boolean;
}

export type BookingEvent =
  | { readonly type: 'payment_approved' }
  | { readonly type: 'payment_expired' }
  | { readonly type: 'customer_cancel' }
  | { readonly type: 'barber_cancel' }
  | { readonly type: 'mark_completed' }
  | { readonly type: 'auto_complete' }
  | { readonly type: 'mark_no_show' }
  | { readonly type: 'dispute_no_show' }
  | { readonly type: 'resolve_dispute'; readonly outcome: 'customer_wins' | 'barber_wins' };

export type TransitionError =
  | 'invalid_transition'
  | 'too_early'
  | 'too_late'
  | 'already_disputed';

export type TransitionResult =
  | { readonly ok: true; readonly booking: Booking }
  | { readonly ok: false; readonly error: TransitionError };

const FINAL: ReadonlySet<BookingStatus> = new Set([
  'expired',
  'completed',
  'cancelled_by_customer',
  'cancelled_by_barber',
  'no_show',
]);

export function isFinal(status: BookingStatus): boolean {
  return FINAL.has(status);
}

export function newBooking(input: {
  startsAt: Date;
  endsAt: Date;
  priceClp: number;
  rateBps: number;
}): Booking {
  if (input.endsAt.getTime() <= input.startsAt.getTime()) {
    throw new RangeError('endsAt debe ser posterior a startsAt');
  }
  assertClp(input.priceClp, 'priceClp');
  applyBps(0, input.rateBps);
  return {
    ...input,
    status: 'pending_payment',
    cancelledLate: false,
    noShowMarkedAt: null,
    disputeResolved: false,
  };
}

const ok = (booking: Booking): TransitionResult => ({ ok: true, booking });
const fail = (error: TransitionError): TransitionResult => ({ ok: false, error });

export function transition(
  b: Booking,
  event: BookingEvent,
  now: Date,
  policy: MarketplacePolicy,
): TransitionResult {
  const t = now.getTime();
  const start = b.startsAt.getTime();
  const end = b.endsAt.getTime();

  switch (event.type) {
    case 'payment_approved':
      if (b.status !== 'pending_payment') return fail('invalid_transition');
      return ok({ ...b, status: 'confirmed' });

    case 'payment_expired':
      if (b.status !== 'pending_payment') return fail('invalid_transition');
      return ok({ ...b, status: 'expired' });

    case 'customer_cancel':
      if (b.status !== 'confirmed') return fail('invalid_transition');
      if (t >= start) return fail('too_late');
      return ok({
        ...b,
        status: 'cancelled_by_customer',
        cancelledLate: start - t < policy.cancellation.freeCancelHours * HOUR_MS,
      });

    // El barbero puede cancelar hasta que la reserva se cierre sola: cubre el
    // caso de no haber atendido, que para el cliente es lo mismo.
    case 'barber_cancel':
      if (b.status !== 'confirmed') return fail('invalid_transition');
      if (t >= end + policy.autoCompleteHours * HOUR_MS) return fail('too_late');
      return ok({ ...b, status: 'cancelled_by_barber' });

    case 'mark_completed':
      if (b.status !== 'confirmed') return fail('invalid_transition');
      if (t < start) return fail('too_early');
      return ok({ ...b, status: 'completed' });

    case 'auto_complete':
      if (b.status !== 'confirmed') return fail('invalid_transition');
      if (t < end + policy.autoCompleteHours * HOUR_MS) return fail('too_early');
      return ok({ ...b, status: 'completed' });

    case 'mark_no_show':
      if (b.status !== 'confirmed') return fail('invalid_transition');
      if (t < start) return fail('too_early');
      if (t > start + policy.noShow.markWindowHours * HOUR_MS) return fail('too_late');
      return ok({ ...b, status: 'no_show', noShowMarkedAt: now });

    case 'dispute_no_show': {
      if (b.status !== 'no_show' || b.noShowMarkedAt === null) return fail('invalid_transition');
      if (b.disputeResolved) return fail('already_disputed');
      const deadline = b.noShowMarkedAt.getTime() + policy.noShow.disputeWindowHours * HOUR_MS;
      if (t > deadline) return fail('too_late');
      return ok({ ...b, status: 'disputed' });
    }

    case 'resolve_dispute':
      if (b.status !== 'disputed') return fail('invalid_transition');
      return ok({
        ...b,
        status: event.outcome === 'customer_wins' ? 'cancelled_by_barber' : 'no_show',
        disputeResolved: true,
      });
  }
}

export interface Settlement {
  readonly chargedClp: number;
  readonly customerRefundClp: number;
  readonly platformFeeClp: number;
  readonly barberNetClp: number;
  /** Cuenta para el umbral de faltas del barbero. */
  readonly barberStrike: boolean;
}

/**
 * Cómo queda repartida la plata de una reserva cerrada. Null si todavía puede
 * cambiar: un no-show solo es definitivo cuando vence el plazo para disputarlo.
 */
export function settle(b: Booking, now: Date, policy: MarketplacePolicy): Settlement | null {
  if (!isFinal(b.status)) return null;

  const fullRefund = (strike: boolean): Settlement => ({
    chargedClp: b.status === 'expired' ? 0 : b.priceClp,
    customerRefundClp: b.status === 'expired' ? 0 : b.priceClp,
    platformFeeClp: 0,
    barberNetClp: 0,
    barberStrike: strike,
  });
  const retain = (retainedClp: number): Settlement => {
    const split = splitAmount(retainedClp, b.rateBps, policy);
    return {
      chargedClp: b.priceClp,
      customerRefundClp: b.priceClp - retainedClp,
      platformFeeClp: split.platformFeeClp,
      barberNetClp: split.barberNetClp,
      barberStrike: false,
    };
  };

  switch (b.status) {
    case 'expired':
      return fullRefund(false);
    case 'cancelled_by_barber':
      return fullRefund(true);
    case 'cancelled_by_customer':
      return b.cancelledLate
        ? retain(b.priceClp - applyBps(b.priceClp, policy.cancellation.lateCancelRefundBps))
        : fullRefund(false);
    case 'no_show': {
      if (!b.disputeResolved && b.noShowMarkedAt !== null) {
        const deadline = b.noShowMarkedAt.getTime() + policy.noShow.disputeWindowHours * HOUR_MS;
        if (now.getTime() <= deadline) return null;
      }
      return retain(b.priceClp);
    }
    case 'completed':
      return retain(b.priceClp);
    default:
      return null;
  }
}
