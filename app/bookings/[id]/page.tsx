import { requestNow } from '@/lib/clock';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth/session';
import { customerCancelAction, customerCheckAction, reviewAction } from '@/lib/actions/booking';
import { bookingForCustomer } from '@/lib/data/bookings';
import { DAY_MS, DEFAULT_POLICY, HOUR_MS } from '@/lib/domain/policy';
import { fmtDay, fmtTime } from '@/app/_components/format';
import { ActionForm, Submit } from '@/app/_components/form';
import { OutcomeBadge } from '@/app/_components/outcome-badge';
import { PushToggle } from '@/app/_components/push-toggle';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tu reserva' };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> };

export default async function BookingPage({ params, searchParams }: Props) {
  const { id } = await params;
  const isNew = (await searchParams).new === '1';
  const user = await requireUser(`/bookings/${id}`);
  const r = /^[0-9a-f-]{36}$/.test(id) ? await bookingForCustomer(id, user.id) : null;
  if (!r) notFound();
  const b = r.booking;
  const now = requestNow();
  const started = b.startsAt.getTime() <= now;
  const lateCancel = b.startsAt.getTime() - now < DEFAULT_POLICY.lateCancelHours * HOUR_MS;
  const canCheck = r.outcome === 'pending' && started && b.customerCheck === null && now <= b.endsAt.getTime() + DEFAULT_POLICY.customerCheckHours * HOUR_MS;
  const canReview = r.outcome === 'completed' && !r.hasReview && now <= b.endsAt.getTime() + DEFAULT_POLICY.reviewWindowDays * DAY_MS;
  const waitingBarber = r.outcome === 'pending' && b.customerCheck === 'attended' && b.barberCheck === null;

  return (
    <main className="page stack-l">
      <Link href="/bookings" className="small muted">Mis horas</Link>

      <article className={isNew ? 'ticket ticket-new stack' : 'ticket stack'}>
        {isNew && <p className="small" style={{ color: 'var(--bottle)', fontWeight: 700 }}>Hora reservada</p>}
        <p className="ticket-when">{fmtDay(b.startsAt)}<br />{fmtTime(b.startsAt)}</p>
        <div>
          <p><strong>{r.barberName}</strong>, {b.serviceName.toLowerCase()}</p>
          <p className="muted">{r.address ? `${r.address}, ${r.commune}` : r.commune}</p>
        </div>
        <div><OutcomeBadge outcome={r.outcome} upcoming={!started} /></div>
      </article>

      {isNew && <PushToggle audience="customer" />}

      {b.status === 'booked' && !started && (
        <section className="stack">
          <p className="muted small">
            {lateCancel
              ? 'Faltan menos de 24 horas: si cancelas ahora cuenta como cancelación tardía. Con 3 faltas en 90 días no podrás reservar por un tiempo.'
              : 'Puedes cancelar sin problema hasta 24 horas antes.'}
          </p>
          <ActionForm action={customerCancelAction} hidden={{ bookingId: b.id }}>
            <Submit className="btn btn-danger" pendingText="Cancelando…">Cancelar reserva</Submit>
          </ActionForm>
        </section>
      )}

      {canCheck && (
        <section className="panel attention stack">
          <h2 style={{ fontSize: 'var(--text-l)' }}>¿Te atendió {r.barberName}?</h2>
          <p className="muted small">Tu respuesta y la del barbero habilitan la reseña. Se responde una sola vez.</p>
          <div className="row">
            <ActionForm action={customerCheckAction} hidden={{ bookingId: b.id, value: 'attended' }} className="">
              <Submit className="btn">Sí, me atendió</Submit>
            </ActionForm>
            <ActionForm action={customerCheckAction} hidden={{ bookingId: b.id, value: 'not_attended' }} className="">
              <Submit className="btn btn-quiet">No me atendió</Submit>
            </ActionForm>
          </div>
        </section>
      )}

      {waitingBarber && (
        <p className="notice">Confirmaste la atención. La reseña se habilita cuando {r.barberName} también la confirme.</p>
      )}

      {canReview && (
        <section className="stack">
          <h2 style={{ fontSize: 'var(--text-l)' }}>Tu reseña</h2>
          <ActionForm action={reviewAction} hidden={{ bookingId: b.id }}>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
              <legend className="small" style={{ fontWeight: 600 }}>¿Cómo te fue?</legend>
              <div className="star-input">
                {/* Orden inverso en el DOM: así el selector ~ pinta las estrellas de la izquierda. */}
                {[5, 4, 3, 2, 1].flatMap((n) => [
                  <input key={`i${n}`} type="radio" id={`star-${n}`} name="stars" value={n} required />,
                  <label key={`l${n}`} htmlFor={`star-${n}`} aria-label={`${n} de 5`}>★</label>,
                ])}
              </div>
            </fieldset>
            <div className="field">
              <label htmlFor="body">Cuéntale a otros cómo fue (opcional)</label>
              <textarea id="body" name="body" maxLength={600} placeholder="El degradado, la puntualidad, el trato…" />
            </div>
            <Submit className="btn btn-block" pendingText="Publicando…">Publicar reseña</Submit>
          </ActionForm>
        </section>
      )}

      {r.hasReview && <p className="notice">Gracias, tu reseña ya está publicada en el perfil de {r.barberName}.</p>}
    </main>
  );
}
