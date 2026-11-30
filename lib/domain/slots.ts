import { addDays, localDate, MINUTE_MS, TZ, zonedToUtc } from './time';

export interface Rule { readonly weekday: number; readonly startMin: number; readonly endMin: number }
export interface Interval { readonly start: Date; readonly end: Date }

export const SLOT_STEP_MIN = 15;
/** Sin reservas de último minuto: el barbero necesita ver que alguien viene. */
export const MIN_LEAD_MIN = 60;
export const HORIZON_DAYS = 30;

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime();
}

export function isBookableDate(date: string, now: Date, tz = TZ): boolean {
  const today = localDate(now, tz);
  return date >= today && date <= addDays(today, HORIZON_DAYS);
}

/** Horas de inicio libres para un servicio en un día local. */
export function availableSlots(input: {
  readonly date: string;
  readonly weekday: number;
  readonly rules: readonly Rule[];
  readonly durationMin: number;
  readonly busy: readonly Interval[];
  readonly now: Date;
  readonly tz?: string;
}): Date[] {
  const tz = input.tz ?? TZ;
  if (!isBookableDate(input.date, input.now, tz)) return [];
  const earliest = input.now.getTime() + MIN_LEAD_MIN * MINUTE_MS;
  const seen = new Set<number>();
  const out: Date[] = [];

  for (const rule of input.rules) {
    if (rule.weekday !== input.weekday) continue;
    for (let m = rule.startMin; m + input.durationMin <= rule.endMin; m += SLOT_STEP_MIN) {
      const start = zonedToUtc(input.date, m, tz);
      const slot = { start, end: new Date(start.getTime() + input.durationMin * MINUTE_MS) };
      if (start.getTime() < earliest || seen.has(start.getTime())) continue;
      if (input.busy.some((b) => overlaps(slot, b))) continue;
      seen.add(start.getTime());
      out.push(start);
    }
  }
  return out.sort((a, b) => a.getTime() - b.getTime());
}

/** Los tramos de un mismo día no se pueden pisar. */
export function rulesOverlap(rules: readonly Rule[]): boolean {
  const byDay = new Map<number, Rule[]>();
  for (const r of rules) byDay.set(r.weekday, [...(byDay.get(r.weekday) ?? []), r]);
  for (const list of byDay.values()) {
    const sorted = [...list].sort((a, b) => a.startMin - b.startMin);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i]!.startMin < sorted[i - 1]!.endMin) return true;
    }
  }
  return false;
}
