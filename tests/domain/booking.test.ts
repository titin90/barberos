import { describe, expect, it } from 'vitest';
import { apply, newBooking, outcome, strikeFor, type Booking, type BookingAction } from '@/lib/domain/booking';
import { DEFAULT_POLICY as P, HOUR_MS } from '@/lib/domain/policy';

const START = new Date('2026-12-10T15:00:00Z');
const END = new Date('2026-12-10T15:45:00Z');
const at = (h: number) => new Date(START.getTime() + h * HOUR_MS);
const afterEnd = (h: number) => new Date(END.getTime() + h * HOUR_MS);

function run(...steps: [BookingAction, Date][]): Booking {
  return steps.reduce((b, [action, now]) => {
    const r = apply(b, action, now, P);
    if (!r.ok) throw new Error(`${action.type}: ${r.error}`);
    return r.booking;
  }, newBooking(START, END));
}
const barber = (value: 'attended' | 'no_show'): BookingAction => ({ type: 'barber_check', value });
const customer = (value: 'attended' | 'not_attended'): BookingAction => ({ type: 'customer_check', value });

describe('newBooking', () => {
  it('nace reservada y sin marcas', () =>
    expect(newBooking(START, END)).toMatchObject({ status: 'booked', barberCheck: null, customerCheck: null }));
  it('rechaza horarios invertidos', () => expect(() => newBooking(END, START)).toThrow(RangeError));
});

describe('cancelaciones', () => {
  it('con 24 h o más no es tardía', () => {
    const b = run([{ type: 'customer_cancel' }, at(-24)]);
    expect(b.cancelledLate).toBe(false);
    expect(strikeFor(outcome(b, at(0), P), b.cancelledLate)).toBeNull();
  });
  it('con menos de 24 h es tardía y le cuenta al cliente', () => {
    const b = run([{ type: 'customer_cancel' }, at(-23.9)]);
    expect(strikeFor(outcome(b, at(0), P), b.cancelledLate)).toBe('customer');
  });
  it('si cancela el barbero le cuenta a él', () => {
    const b = run([{ type: 'barber_cancel' }, at(-1)]);
    expect(outcome(b, at(0), P)).toBe('cancelled_by_barber');
    expect(strikeFor('cancelled_by_barber', false)).toBe('barber');
  });
  it('nadie cancela después de la hora', () => {
    expect(apply(newBooking(START, END), { type: 'customer_cancel' }, at(0), P)).toEqual({ ok: false, error: 'too_late' });
    expect(apply(newBooking(START, END), { type: 'barber_cancel' }, at(0), P)).toEqual({ ok: false, error: 'too_late' });
  });
  it('una cancelada no acepta más acciones', () => {
    const b = run([{ type: 'customer_cancel' }, at(-48)]);
    expect(apply(b, barber('attended'), at(1), P)).toEqual({ ok: false, error: 'not_booked' });
  });
});

describe('confirmaciones', () => {
  it('no se marca antes de la hora', () => {
    expect(apply(newBooking(START, END), barber('attended'), at(-0.1), P)).toEqual({ ok: false, error: 'too_early' });
    expect(apply(newBooking(START, END), customer('attended'), at(-0.1), P)).toEqual({ ok: false, error: 'too_early' });
  });
  it('plazos: barbero 48 h y cliente 7 días desde el término', () => {
    expect(apply(newBooking(START, END), barber('attended'), afterEnd(48.1), P)).toEqual({ ok: false, error: 'too_late' });
    expect(apply(newBooking(START, END), customer('attended'), afterEnd(168), P).ok).toBe(true);
    expect(apply(newBooking(START, END), customer('attended'), afterEnd(168.1), P)).toEqual({ ok: false, error: 'too_late' });
  });
  it('cada uno marca una sola vez', () => {
    const b = run([barber('no_show'), at(1)]);
    expect(apply(b, barber('attended'), at(2), P)).toEqual({ ok: false, error: 'already_checked' });
    const c = run([customer('attended'), at(1)]);
    expect(apply(c, customer('not_attended'), at(2), P)).toEqual({ ok: false, error: 'already_checked' });
  });
});

describe('outcome', () => {
  it('sin marcas y con plazos abiertos queda pendiente', () =>
    expect(outcome(newBooking(START, END), afterEnd(1), P)).toBe('pending'));
  it('los dos confirman: completada', () =>
    expect(outcome(run([barber('attended'), at(1)], [customer('attended'), at(2)]), at(2), P)).toBe('completed'));
  it('se contradicen: en disputa, en los dos sentidos', () => {
    expect(outcome(run([barber('attended'), at(1)], [customer('not_attended'), at(2)]), at(2), P)).toBe('disputed');
    expect(outcome(run([barber('no_show'), at(1)], [customer('attended'), at(2)]), at(2), P)).toBe('disputed');
  });
  it('los dos dicen que no hubo: no-show del cliente', () =>
    expect(outcome(run([barber('no_show'), at(1)], [customer('not_attended'), at(2)]), at(2), P)).toBe('no_show'));
  it('no-show sin respuesta del cliente se resuelve al cerrar su plazo', () => {
    const b = run([barber('no_show'), at(1)]);
    expect(outcome(b, afterEnd(168), P)).toBe('pending');
    expect(outcome(b, afterEnd(168.1), P)).toBe('no_show');
    expect(strikeFor('no_show', false)).toBe('customer');
  });
  it('el cliente dice que no lo atendieron y el barbero calla: falta del barbero', () => {
    const b = run([customer('not_attended'), at(1)]);
    expect(outcome(b, afterEnd(48), P)).toBe('pending');
    expect(outcome(b, afterEnd(48.1), P)).toBe('barber_absent');
    expect(strikeFor('barber_absent', false)).toBe('barber');
  });
  it('solo una confirmación de atención: sin confirmar', () => {
    expect(outcome(run([barber('attended'), at(1)]), afterEnd(168.1), P)).toBe('unconfirmed');
    expect(outcome(run([customer('attended'), at(1)]), afterEnd(48.1), P)).toBe('unconfirmed');
  });
  it('nadie marcó nada: sin marcar y sin faltas', () => {
    const o = outcome(newBooking(START, END), afterEnd(168.1), P);
    expect(o).toBe('unmarked');
    expect(strikeFor(o, false)).toBeNull();
  });
  it('disputa y completada no cuentan como falta', () => {
    expect(strikeFor('disputed', false)).toBeNull();
    expect(strikeFor('completed', false)).toBeNull();
  });
});
