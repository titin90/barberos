import { describe, expect, it } from 'vitest';
import { formatPhone, normalizeChileMobile } from '@/lib/domain/phone';
import { isValidSlug, slugify } from '@/lib/domain/slug';
import { addDays, hhmmToMinutes, localDate, localMinutes, minutesToHHMM, parseDate, weekdayOf, zonedToUtc } from '@/lib/domain/time';

describe('normalizeChileMobile', () => {
  it.each(['+56 9 1234 5678', '56912345678', '912345678', '9 1234-5678', '(+56) 9 12345678'])('acepta %s', (v) =>
    expect(normalizeChileMobile(v)).toBe('+56912345678'));
  it.each(['', '12345678', '+56 2 2123 4567', '+54 9 1234 5678', '9123456789'])('rechaza %s', (v) =>
    expect(normalizeChileMobile(v)).toBeNull());
  it('formatea', () => expect(formatPhone('+56912345678')).toBe('+56 9 1234 5678'));
});

describe('slug', () => {
  it('quita tildes y signos', () => expect(slugify('  Peñalolén Barber´s Ñuñoa!! ')).toBe('penalolen-barber-s-nunoa'));
  it('limita a 40 sin guion final', () => {
    const s = slugify('a'.repeat(39) + ' bbbb');
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s.endsWith('-')).toBe(false);
  });
  it('valida', () => {
    expect(isValidSlug('juan-perez')).toBe(true);
    expect(isValidSlug('ju')).toBe(false);
    expect(isValidSlug('juan--perez')).toBe(false);
  });
});

describe('time', () => {
  it('Santiago en verano es UTC-3', () =>
    expect(zonedToUtc('2026-12-10', 600).toISOString()).toBe('2026-12-10T13:00:00.000Z'));
  it('Santiago en invierno es UTC-4', () =>
    expect(zonedToUtc('2026-07-10', 600).toISOString()).toBe('2026-07-10T14:00:00.000Z'));
  it('ida y vuelta', () => {
    const d = zonedToUtc('2026-12-10', 23 * 60 + 30);
    expect(localDate(d)).toBe('2026-12-10');
    expect(localMinutes(d)).toBe(23 * 60 + 30);
  });
  it('fechas', () => {
    expect(weekdayOf('2026-11-30')).toBe(1);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(parseDate('2026-02-30')).toBeNull();
  });
  it('horas', () => {
    expect(minutesToHHMM(570)).toBe('09:30');
    expect(hhmmToMinutes('09:30')).toBe(570);
    expect(hhmmToMinutes('24:00')).toBe(1440);
    expect(hhmmToMinutes('25:00')).toBeNull();
  });
});
