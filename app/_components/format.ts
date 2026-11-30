import { TZ } from '@/lib/domain/time';

const dayFmt = new Intl.DateTimeFormat('es-CL', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
const timeFmt = new Intl.DateTimeFormat('es-CL', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const shortDayFmt = new Intl.DateTimeFormat('es-CL', { timeZone: TZ, weekday: 'short' });
const dateFmt = new Intl.DateTimeFormat('es-CL', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const fmtDay = (d: Date) => cap(dayFmt.format(d));
export const fmtTime = (d: Date) => timeFmt.format(d);
export const fmtShortDay = (d: Date) => cap(shortDayFmt.format(d).replace('.', ''));
export const fmtDate = (d: Date) => dateFmt.format(d);
export const fmtClp = (n: number) => `$${n.toLocaleString('es-CL')}`;
export const fmtDuration = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);
