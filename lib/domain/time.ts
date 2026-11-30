/** Todo horario se guarda en UTC y se muestra en la hora del local. */
export const TZ = 'America/Santiago';

const MINUTE_MS = 60_000;

const partsFormatter = new Map<string, Intl.DateTimeFormat>();
function formatterFor(tz: string): Intl.DateTimeFormat {
  let f = partsFormatter.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    partsFormatter.set(tz, f);
  }
  return f;
}

interface Wall { year: number; month: number; day: number; hour: number; minute: number; second: number }

function wallTime(date: Date, tz: string): Wall {
  const out: Record<string, number> = {};
  for (const p of formatterFor(tz).formatToParts(date)) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out.year ?? 0, month: out.month ?? 0, day: out.day ?? 0,
    hour: out.hour ?? 0, minute: out.minute ?? 0, second: out.second ?? 0,
  };
}

/** Diferencia entre la hora local y UTC en ese instante, en ms. */
function offsetMs(date: Date, tz: string): number {
  const w = wallTime(date, tz);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

export function parseDate(date: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return { year, month, day };
}

/** Instante UTC de una hora local ("2026-12-10", 600 → 10:00 en Santiago). */
export function zonedToUtc(date: string, minutesOfDay: number, tz = TZ): Date {
  const p = parseDate(date);
  if (!p) throw new RangeError(`fecha inválida: ${date}`);
  const naive = Date.UTC(p.year, p.month - 1, p.day, 0, minutesOfDay);
  let guess = naive - offsetMs(new Date(naive), tz);
  // Segunda pasada por si el cambio de horario cae entre medio.
  guess = naive - offsetMs(new Date(guess), tz);
  return new Date(guess);
}

export function localDate(instant: Date, tz = TZ): string {
  const w = wallTime(instant, tz);
  return `${w.year}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}`;
}

export function localMinutes(instant: Date, tz = TZ): number {
  const w = wallTime(instant, tz);
  return w.hour * 60 + w.minute;
}

/** 0 = domingo … 6 = sábado. */
export function weekdayOf(date: string): number {
  const p = parseDate(date);
  if (!p) throw new RangeError(`fecha inválida: ${date}`);
  return new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
}

export function addDays(date: string, days: number): string {
  const p = parseDate(date);
  if (!p) throw new RangeError(`fecha inválida: ${date}`);
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return d.toISOString().slice(0, 10);
}

export function minutesToHHMM(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

export function hhmmToMinutes(value: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return value === '24:00' ? 1440 : null;
}

export { MINUTE_MS };
