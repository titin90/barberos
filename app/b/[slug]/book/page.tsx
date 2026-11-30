import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser } from '@/lib/auth/session';
import { createBookingAction } from '@/lib/actions/booking';
import { barberBySlug } from '@/lib/data/barbers';
import { serviceOf, slotsFor, upcomingBooking, workingWeekdays } from '@/lib/data/bookings';
import { addDays, localDate, parseDate, weekdayOf, zonedToUtc } from '@/lib/domain/time';
import { fmtClp, fmtDay, fmtDuration, fmtShortDay, fmtTime } from '@/app/_components/format';
import { ActionForm, Submit } from '@/app/_components/form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Reservar hora' };

const DAYS_SHOWN = 21;

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ service?: string; date?: string }> };

export default async function BookPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { service: serviceId, date: dateParam } = await searchParams;
  const barber = await barberBySlug(slug);
  if (!barber || !barber.published || !serviceId) notFound();
  const service = /^[0-9a-f-]{36}$/.test(serviceId) ? await serviceOf(barber.id, serviceId) : null;
  if (!service) notFound();

  const user = await currentUser();
  const current = user ? await upcomingBooking(user.id) : null;
  const today = localDate(new Date());
  const working = await workingWeekdays(barber.id);
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today, i));

  // Si no viene fecha, el primer día con horas libres.
  let date = dateParam && parseDate(dateParam) && days.includes(dateParam) ? dateParam : null;
  let slots: Date[] = [];
  if (date) {
    slots = await slotsFor(barber, service.durationMin, date);
  } else {
    for (const d of days) {
      if (!working.has(weekdayOf(d))) continue;
      slots = await slotsFor(barber, service.durationMin, d);
      if (slots.length > 0) { date = d; break; }
    }
    date ??= today;
  }

  const href = (d: string) => `/b/${slug}/book?service=${service.id}&date=${d}`;

  return (
    <main className="page stack-l">
      <div className="stack" style={{ gap: 'var(--space-2)' }}>
        <Link href={`/b/${slug}`} className="small muted">Volver a {barber.displayName}</Link>
        <h1 style={{ fontSize: 'var(--text-xl)' }}>{service.name}</h1>
        <p className="muted">
          Con {barber.displayName}, {fmtDuration(service.durationMin)}, {fmtClp(service.priceClp)} en el local
        </p>
      </div>

      {current && (
        <p className="notice">
          Ya tienes una hora con {current.barberName}. Puedes tener una reservada a la vez: <Link href={`/bookings/${current.id}`}>ver o cancelar</Link>.
        </p>
      )}

      <nav className="days" aria-label="Elegir día">
        {days.map((d) => {
          const noon = zonedToUtc(d, 12 * 60);
          const open = working.has(weekdayOf(d));
          return (
            <Link key={d} href={href(d)} className="day" aria-current={d === date ? 'true' : undefined} aria-disabled={!open ? 'true' : undefined} scroll={false}>
              <span>{fmtShortDay(noon)}</span>
              <strong>{Number(d.slice(8))}</strong>
            </Link>
          );
        })}
      </nav>

      <section className="stack">
        <h2 style={{ fontSize: 'var(--text-l)' }}>{fmtDay(zonedToUtc(date, 12 * 60))}</h2>
        {slots.length === 0 ? (
          <p className="muted">No quedan horas este día. Prueba otro.</p>
        ) : (
          <ActionForm action={createBookingAction} hidden={{ barberId: barber.id, serviceId: service.id, returnTo: href(date) }}>
            <fieldset className="slots" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="small muted" style={{ marginBottom: 'var(--space-2)' }}>Elige la hora</legend>
              {slots.map((s, i) => (
                <label key={s.toISOString()} className="slot">
                  <input type="radio" name="startsAt" value={s.toISOString()} required defaultChecked={i === 0 && slots.length === 1} />
                  <span>{fmtTime(s)}</span>
                </label>
              ))}
            </fieldset>
            {!user && <p className="small muted">Para reservar te pediremos tu celular. Te llega un código para entrar.</p>}
            <Submit className="btn btn-block" pendingText="Reservando…">Reservar esta hora</Submit>
            <p className="small muted">Puedes cancelar sin problema hasta 24 horas antes.</p>
          </ActionForm>
        )}
      </section>
    </main>
  );
}
