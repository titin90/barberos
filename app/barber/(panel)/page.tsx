import { requestNow } from '@/lib/clock';
import type { Metadata } from 'next';
import Link from 'next/link';
import { requireBarber } from '@/lib/auth/session';
import { barberCancelAction, barberCheckAction } from '@/lib/actions/booking';
import { setPublishedAction } from '@/lib/actions/barber';
import { barberById, MIN_PHOTOS_TO_PUBLISH, penalizedSet, publishChecklist } from '@/lib/data/barbers';
import { barberAgenda, barberPendingChecks } from '@/lib/data/bookings';
import { formatPhone } from '@/lib/domain/phone';
import { addDays, localDate, zonedToUtc } from '@/lib/domain/time';
import { fmtDay, fmtTime } from '@/app/_components/format';
import { ActionForm, Submit } from '@/app/_components/form';
import { OutcomeBadge } from '@/app/_components/outcome-badge';
import { PushToggle } from '@/app/_components/push-toggle';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Mi agenda' };

const DAYS = 7;

export default async function AgendaPage() {
  const { barber: session } = await requireBarber('/barber');
  const today = localDate(new Date());
  const [barber, pending, agenda, checklist, penalized] = await Promise.all([
    barberById(session.id),
    barberPendingChecks(session.id),
    barberAgenda(session.id, zonedToUtc(today, 0), zonedToUtc(addDays(today, DAYS), 0)),
    publishChecklist(session.id),
    penalizedSet([session.id]),
  ]);
  if (!barber) return null;

  const byDay = new Map<string, typeof agenda>();
  for (const a of agenda) {
    const d = localDate(a.booking.startsAt);
    byDay.set(d, [...(byDay.get(d) ?? []), a]);
  }
  const now = requestNow();
  const ready = checklist.services > 0 && checklist.rules > 0 && checklist.photos >= MIN_PHOTOS_TO_PUBLISH;

  return (
    <div className="stack-l">
      <div className="stack" style={{ gap: 'var(--space-2)' }}>
        <h1 style={{ fontSize: 'var(--text-xl)' }}>Mi agenda</h1>
        {barber.published && <Link href={`/b/${barber.slug}`} className="small muted">Ver mi perfil público</Link>}
      </div>

      {penalized.has(barber.id) && (
        <p className="notice notice-error">Tienes 3 faltas en los últimos 90 días (cancelar o no atender). Bajaste en el directorio y tu sello no se muestra hasta que bajen.</p>
      )}

      {!barber.published && (
        <section className="panel stack">
          <h3>Publica tu perfil</h3>
          <ul className="checklist">
            <li className={checklist.services > 0 ? 'done' : 'todo'}>{checklist.services > 0 ? '✓' : '○'} <Link href="/barber/services">Al menos un servicio</Link></li>
            <li className={checklist.rules > 0 ? 'done' : 'todo'}>{checklist.rules > 0 ? '✓' : '○'} <Link href="/barber/hours">Tu horario de atención</Link></li>
            <li className={checklist.photos >= MIN_PHOTOS_TO_PUBLISH ? 'done' : 'todo'}>{checklist.photos >= MIN_PHOTOS_TO_PUBLISH ? '✓' : '○'} <Link href="/barber/portfolio">{MIN_PHOTOS_TO_PUBLISH} fotos de tus cortes ({checklist.photos} subidas)</Link></li>
          </ul>
          <ActionForm action={setPublishedAction} hidden={{ publish: '1' }}>
            <Submit className={ready ? 'btn btn-block' : 'btn btn-quiet btn-block'}>Publicar mi perfil</Submit>
          </ActionForm>
        </section>
      )}

      {barber.published && <PushToggle audience="barber" />}

      {pending.length > 0 && (
        <section className="stack">
          <h2 style={{ fontSize: 'var(--text-l)' }}>¿Vinieron?</h2>
          <p className="small muted">Marca cada cita. Sin tu marca, el cliente no puede dejarte reseña.</p>
          <div className="panel attention divided" style={{ paddingBlock: 0 }}>
            {pending.map((a) => (
              <div key={a.booking.id} className="stack" style={{ gap: 'var(--space-2)' }}>
                <div>
                  <strong>{a.customerName}</strong>
                  <p className="small muted">{fmtDay(a.booking.startsAt)}, {fmtTime(a.booking.startsAt)}. {a.booking.serviceName}</p>
                </div>
                <div className="row">
                  <ActionForm action={barberCheckAction} hidden={{ bookingId: a.booking.id, value: 'attended' }} className="">
                    <Submit className="btn btn-small">Vino</Submit>
                  </ActionForm>
                  <ActionForm action={barberCheckAction} hidden={{ bookingId: a.booking.id, value: 'no_show' }} className="">
                    <Submit className="btn btn-quiet btn-small">No vino</Submit>
                  </ActionForm>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="stack-l">
        {Array.from({ length: DAYS }, (_, i) => addDays(today, i)).map((d) => {
          const items = byDay.get(d) ?? [];
          if (items.length === 0 && d !== today) return null;
          return (
            <div key={d} className="agenda-day">
              <h3>{d === today ? 'Hoy' : fmtDay(zonedToUtc(d, 12 * 60))}</h3>
              {items.length === 0 && <p className="muted small">Sin horas reservadas.</p>}
              {items.map((a) => {
                const cancelled = a.booking.status !== 'booked';
                const future = a.booking.startsAt.getTime() > now;
                return (
                  <div key={a.booking.id} className={cancelled ? 'agenda-item is-cancelled' : 'agenda-item'}>
                    <span className="agenda-time">{fmtTime(a.booking.startsAt)}</span>
                    <div className="stack" style={{ gap: 'var(--space-1)' }}>
                      <div className="row between">
                        <strong>{a.customerName}</strong>
                        <OutcomeBadge outcome={a.outcome} upcoming={future} />
                      </div>
                      <p className="small muted">{a.booking.serviceName}, <a href={`tel:${a.customerPhone}`}>{formatPhone(a.customerPhone)}</a></p>
                      {!cancelled && future && (
                        <details>
                          <summary className="small muted" style={{ cursor: 'pointer' }}>Cancelar esta hora</summary>
                          <ActionForm action={barberCancelAction} hidden={{ bookingId: a.booking.id }}>
                            <p className="small muted">Avísale al cliente. Cancelar cuenta como falta tuya.</p>
                            <Submit className="btn btn-danger btn-small">Cancelar hora</Submit>
                          </ActionForm>
                        </details>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </section>

      {barber.published && (
        <ActionForm action={setPublishedAction} hidden={{ publish: '0' }}>
          <Submit className="link-btn small">Ocultar mi perfil del directorio</Submit>
        </ActionForm>
      )}
    </div>
  );
}
