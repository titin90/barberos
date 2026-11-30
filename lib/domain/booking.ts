import { HOUR_MS, type MarketplacePolicy } from './policy';

export type BookingStatus = 'booked' | 'cancelled_by_customer' | 'cancelled_by_barber';
export type BarberCheck = 'attended' | 'no_show';
export type CustomerCheck = 'attended' | 'not_attended';

export interface Booking {
  readonly status: BookingStatus;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly cancelledLate: boolean;
  readonly barberCheck: BarberCheck | null;
  readonly customerCheck: CustomerCheck | null;
}

export type BookingAction =
  | { readonly type: 'customer_cancel' }
  | { readonly type: 'barber_cancel' }
  | { readonly type: 'barber_check'; readonly value: BarberCheck }
  | { readonly type: 'customer_check'; readonly value: CustomerCheck };

export type ActionError = 'not_booked' | 'too_early' | 'too_late' | 'already_checked';

export type ActionResult =
  | { readonly ok: true; readonly booking: Booking }
  | { readonly ok: false; readonly error: ActionError };

export function newBooking(startsAt: Date, endsAt: Date): Booking {
  if (endsAt.getTime() <= startsAt.getTime()) {
    throw new RangeError('endsAt debe ser posterior a startsAt');
  }
  return { status: 'booked', startsAt, endsAt, cancelledLate: false, barberCheck: null, customerCheck: null };
}

const ok = (booking: Booking): ActionResult => ({ ok: true, booking });
const fail = (error: ActionError): ActionResult => ({ ok: false, error });

export function apply(b: Booking, action: BookingAction, now: Date, policy: MarketplacePolicy): ActionResult {
  if (b.status !== 'booked') return fail('not_booked');
  const t = now.getTime();
  const start = b.startsAt.getTime();
  const end = b.endsAt.getTime();

  switch (action.type) {
    case 'customer_cancel':
      if (t >= start) return fail('too_late');
      return ok({ ...b, status: 'cancelled_by_customer', cancelledLate: start - t < policy.lateCancelHours * HOUR_MS });

    // Después de la hora, que el barbero no atendió se declara con barber_check
    // o lo dice el cliente; cancelar ya no corresponde.
    case 'barber_cancel':
      if (t >= start) return fail('too_late');
      return ok({ ...b, status: 'cancelled_by_barber' });

    // La confirmación es una sola vez: si se pudiera cambiar, el barbero
    // corregiría su marca después de ver la del cliente.
    case 'barber_check':
      if (t < start) return fail('too_early');
      if (t > end + policy.barberCheckHours * HOUR_MS) return fail('too_late');
      if (b.barberCheck !== null) return fail('already_checked');
      return ok({ ...b, barberCheck: action.value });

    case 'customer_check':
      if (t < start) return fail('too_early');
      if (t > end + policy.customerCheckHours * HOUR_MS) return fail('too_late');
      if (b.customerCheck !== null) return fail('already_checked');
      return ok({ ...b, customerCheck: action.value });
  }
}

/**
 * Resultado de una cita a partir de las dos confirmaciones.
 *
 * - completed: los dos dicen que hubo atención. Es lo único que habilita reseña.
 * - no_show: el barbero dice que no llegó y el cliente no lo contradice.
 * - barber_absent: el cliente dice que no lo atendieron y el barbero no lo contradice.
 * - disputed: se contradicen. Sin reseña y queda para revisión.
 * - unconfirmed: el barbero marcó atención y el cliente nunca confirmó.
 * - unmarked: nadie marcó nada dentro de plazo.
 * - pending: todavía puede cambiar.
 */
export type Outcome =
  | 'cancelled_by_customer'
  | 'cancelled_by_barber'
  | 'pending'
  | 'completed'
  | 'no_show'
  | 'barber_absent'
  | 'disputed'
  | 'unconfirmed'
  | 'unmarked';

export function outcome(b: Booking, now: Date, policy: MarketplacePolicy): Outcome {
  if (b.status !== 'booked') return b.status;
  const { barberCheck: bc, customerCheck: cc } = b;

  if (bc === 'attended' && cc === 'attended') return 'completed';
  if ((bc === 'attended' && cc === 'not_attended') || (bc === 'no_show' && cc === 'attended')) {
    return 'disputed';
  }
  if (bc === 'no_show' && cc === 'not_attended') return 'no_show';

  const end = b.endsAt.getTime();
  const t = now.getTime();
  const barberOpen = bc === null && t <= end + policy.barberCheckHours * HOUR_MS;
  const customerOpen = cc === null && t <= end + policy.customerCheckHours * HOUR_MS;
  if (barberOpen || customerOpen) return 'pending';

  if (bc === 'no_show') return 'no_show';
  if (cc === 'not_attended') return 'barber_absent';
  if (bc === 'attended') return 'unconfirmed';
  if (cc === 'attended') return 'unconfirmed';
  return 'unmarked';
}

/** A quién le cuenta como falta, si a alguien. */
export function strikeFor(o: Outcome, cancelledLate: boolean): 'barber' | 'customer' | null {
  if (o === 'cancelled_by_barber' || o === 'barber_absent') return 'barber';
  if (o === 'no_show') return 'customer';
  if (o === 'cancelled_by_customer' && cancelledLate) return 'customer';
  return null;
}
