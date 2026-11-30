import { describe, expect, it } from 'vitest';
import { newBooking, settle, transition, type Booking, type BookingEvent } from '@/lib/domain/booking';
import { DEFAULT_POLICY as P, HOUR_MS } from '@/lib/domain/policy';

const START = new Date('2026-12-10T15:00:00Z');
const END = new Date('2026-12-10T15:45:00Z');
const at = (hoursFromStart: number) => new Date(START.getTime() + hoursFromStart * HOUR_MS);

const pending = () => newBooking({ startsAt: START, endsAt: END, priceClp: 16_000, rateBps: 1000 });

function run(b: Booking, ...steps: [BookingEvent, Date][]): Booking {
  return steps.reduce((acc, [event, now]) => {
    const r = transition(acc, event, now, P);
    if (!r.ok) throw new Error(`${event.type}: ${r.error}`);
    return r.booking;
  }, b);
}
const confirmed = () => run(pending(), [{ type: 'payment_approved' }, at(-72)]);

describe('newBooking', () => {
  it('nace esperando el pago', () => expect(pending().status).toBe('pending_payment'));
  it('rechaza horarios invertidos y precios inválidos', () => {
    expect(() => newBooking({ startsAt: END, endsAt: START, priceClp: 1, rateBps: 1 })).toThrow();
    expect(() => newBooking({ startsAt: START, endsAt: END, priceClp: 1.5, rateBps: 1 })).toThrow();
    expect(() => newBooking({ startsAt: START, endsAt: END, priceClp: 1, rateBps: 20_000 })).toThrow();
  });
});

describe('transition', () => {
  it('no se confirma dos veces', () => {
    expect(transition(confirmed(), { type: 'payment_approved' }, at(-1), P)).toEqual({ ok: false, error: 'invalid_transition' });
  });

  it('el pago vencido cierra la reserva sin cobrar', () => {
    const b = run(pending(), [{ type: 'payment_expired' }, at(-72)]);
    expect(settle(b, at(0), P)).toMatchObject({ chargedClp: 0, customerRefundClp: 0, platformFeeClp: 0 });
  });

  it('cancelar con 24 h o más es gratis', () => {
    const b = run(confirmed(), [{ type: 'customer_cancel' }, at(-24)]);
    expect(b.cancelledLate).toBe(false);
    expect(settle(b, at(0), P)).toMatchObject({ customerRefundClp: 16_000, barberNetClp: 0, platformFeeClp: 0 });
  });

  it('cancelar con menos de 24 h devuelve la mitad', () => {
    const b = run(confirmed(), [{ type: 'customer_cancel' }, at(-23.9)]);
    expect(settle(b, at(0), P)).toEqual({
      chargedClp: 16_000, customerRefundClp: 8_000, platformFeeClp: 800, barberNetClp: 7_200, barberStrike: false,
    });
  });

  it('el cliente no cancela después de la hora', () => {
    expect(transition(confirmed(), { type: 'customer_cancel' }, at(0), P)).toEqual({ ok: false, error: 'too_late' });
  });

  it('si cancela el barbero, devolución completa y falta', () => {
    const b = run(confirmed(), [{ type: 'barber_cancel' }, at(-1)]);
    expect(settle(b, at(0), P)).toMatchObject({ customerRefundClp: 16_000, barberStrike: true });
  });

  it('completar exige que la cita haya empezado', () => {
    expect(transition(confirmed(), { type: 'mark_completed' }, at(-0.1), P)).toEqual({ ok: false, error: 'too_early' });
    const b = run(confirmed(), [{ type: 'mark_completed' }, at(0.5)]);
    expect(settle(b, at(1), P)).toMatchObject({ platformFeeClp: 1_600, barberNetClp: 14_400 });
  });

  it('se completa sola 12 h después del término', () => {
    const endPlus = (h: number) => new Date(END.getTime() + h * HOUR_MS);
    expect(transition(confirmed(), { type: 'auto_complete' }, endPlus(11.9), P)).toEqual({ ok: false, error: 'too_early' });
    expect(run(confirmed(), [{ type: 'auto_complete' }, endPlus(12)]).status).toBe('completed');
    expect(transition(confirmed(), { type: 'barber_cancel' }, endPlus(12), P)).toEqual({ ok: false, error: 'too_late' });
  });

  describe('no-show', () => {
    it('se marca solo entre la hora y 2 h después', () => {
      expect(transition(confirmed(), { type: 'mark_no_show' }, at(-0.1), P)).toEqual({ ok: false, error: 'too_early' });
      expect(transition(confirmed(), { type: 'mark_no_show' }, at(2.1), P)).toEqual({ ok: false, error: 'too_late' });
    });

    it('no se liquida mientras se puede disputar', () => {
      const b = run(confirmed(), [{ type: 'mark_no_show' }, at(1)]);
      expect(settle(b, at(48), P)).toBeNull();
      expect(settle(b, at(49.1), P)).toMatchObject({ customerRefundClp: 0, barberNetClp: 14_400 });
    });

    it('disputa ganada por el cliente: devolución y falta', () => {
      const b = run(confirmed(),
        [{ type: 'mark_no_show' }, at(1)],
        [{ type: 'dispute_no_show' }, at(10)],
        [{ type: 'resolve_dispute', outcome: 'customer_wins' }, at(30)]);
      expect(settle(b, at(30), P)).toMatchObject({ customerRefundClp: 16_000, barberStrike: true });
    });

    it('disputa ganada por el barbero: queda cobrado y no se disputa de nuevo', () => {
      const b = run(confirmed(),
        [{ type: 'mark_no_show' }, at(1)],
        [{ type: 'dispute_no_show' }, at(10)],
        [{ type: 'resolve_dispute', outcome: 'barber_wins' }, at(20)]);
      expect(settle(b, at(20), P)).toMatchObject({ customerRefundClp: 0, platformFeeClp: 1_600 });
      expect(transition(b, { type: 'dispute_no_show' }, at(21), P)).toEqual({ ok: false, error: 'already_disputed' });
    });

    it('no se disputa fuera de plazo', () => {
      const b = run(confirmed(), [{ type: 'mark_no_show' }, at(1)]);
      expect(transition(b, { type: 'dispute_no_show' }, at(49.1), P)).toEqual({ ok: false, error: 'too_late' });
    });
  });

  it('estados abiertos no se liquidan', () => {
    expect(settle(pending(), at(0), P)).toBeNull();
    expect(settle(confirmed(), at(0), P)).toBeNull();
  });

  it('la plata siempre cuadra', () => {
    const cases: Booking[] = [
      run(confirmed(), [{ type: 'customer_cancel' }, at(-2)]),
      run(confirmed(), [{ type: 'mark_completed' }, at(1)]),
      run(confirmed(), [{ type: 'barber_cancel' }, at(-2)]),
    ];
    for (const b of cases) {
      const s = settle(b, at(100), P);
      expect(s).not.toBeNull();
      if (s) expect(s.customerRefundClp + s.platformFeeClp + s.barberNetClp).toBe(s.chargedClp);
    }
  });
});
