import { describe, expect, it } from 'vitest';
import { availableSlots, isBookableDate, rulesOverlap } from '@/lib/domain/slots';
import { localMinutes, minutesToHHMM, zonedToUtc } from '@/lib/domain/time';

const DATE = '2026-12-10'; // jueves
const NOW = zonedToUtc('2026-12-09', 12 * 60);
const rules = [{ weekday: 4, startMin: 10 * 60, endMin: 12 * 60 }];
const hhmm = (ds: Date[]) => ds.map((d) => minutesToHHMM(localMinutes(d)));

describe('availableSlots', () => {
  it('cada 15 minutos mientras quepa el servicio', () =>
    expect(hhmm(availableSlots({ date: DATE, weekday: 4, rules, durationMin: 45, busy: [], now: NOW })))
      .toEqual(['10:00', '10:15', '10:30', '10:45', '11:00', '11:15']));
  it('otro día de la semana no tiene horas', () =>
    expect(availableSlots({ date: DATE, weekday: 5, rules, durationMin: 30, busy: [], now: NOW })).toEqual([]));
  it('salta lo ocupado', () => {
    const busy = [{ start: zonedToUtc(DATE, 10 * 60 + 30), end: zonedToUtc(DATE, 11 * 60) }];
    expect(hhmm(availableSlots({ date: DATE, weekday: 4, rules, durationMin: 30, busy, now: NOW })))
      .toEqual(['10:00', '11:00', '11:15', '11:30']);
  });
  it('nada antes de una hora desde ahora', () => {
    const now = zonedToUtc(DATE, 10 * 60 + 20);
    expect(hhmm(availableSlots({ date: DATE, weekday: 4, rules, durationMin: 30, busy: [], now })))
      .toEqual(['11:30']);
  });
  it('tramos repetidos no duplican horas', () =>
    expect(availableSlots({ date: DATE, weekday: 4, rules: [...rules, ...rules], durationMin: 60, busy: [], now: NOW })).toHaveLength(5));
  it('fuera del horizonte o en el pasado no hay horas', () => {
    expect(availableSlots({ date: '2027-02-01', weekday: 1, rules: [{ weekday: 1, startMin: 600, endMin: 700 }], durationMin: 30, busy: [], now: NOW })).toEqual([]);
    expect(isBookableDate('2026-12-08', NOW)).toBe(false);
    expect(isBookableDate('2026-12-09', NOW)).toBe(true);
    expect(isBookableDate('2027-01-08', NOW)).toBe(true);
    expect(isBookableDate('2027-01-09', NOW)).toBe(false);
  });
});

describe('rulesOverlap', () => {
  it('detecta tramos que se pisan el mismo día', () => {
    expect(rulesOverlap([{ weekday: 1, startMin: 600, endMin: 780 }, { weekday: 1, startMin: 840, endMin: 1200 }])).toBe(false);
    expect(rulesOverlap([{ weekday: 1, startMin: 600, endMin: 780 }, { weekday: 1, startMin: 770, endMin: 1200 }])).toBe(true);
    expect(rulesOverlap([{ weekday: 1, startMin: 600, endMin: 780 }, { weekday: 2, startMin: 600, endMin: 780 }])).toBe(false);
  });
});
