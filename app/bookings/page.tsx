import { requestNow } from '@/lib/clock';
import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { customerBookings } from '@/lib/data/bookings';
import { fmtDay, fmtTime } from '@/app/_components/format';
import { OutcomeBadge } from '@/app/_components/outcome-badge';
import { PushToggle } from '@/app/_components/push-toggle';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Mis horas' };

export default async function BookingsPage() {
  const user = await requireUser('/bookings');
  const rows = await customerBookings(user.id);
  const now = requestNow();

  const upcoming = rows.filter((r) => r.booking.status === 'booked' && r.booking.startsAt.getTime() > now).reverse();
  const toConfirm = rows.filter((r) => r.outcome === 'pending' && r.booking.startsAt.getTime() <= now && r.booking.customerCheck === null);
  const toReview = rows.filter((r) => r.outcome === 'completed' && !r.hasReview && now - r.booking.endsAt.getTime() < 14 * 86_400_000);
  const shown = new Set([...upcoming, ...toConfirm, ...toReview].map((r) => r.booking.id));
  const past = rows.filter((r) => !shown.has(r.booking.id));

  const Item = ({ r, cta }: { r: (typeof rows)[number]; cta?: string }) => (
    <Link href={`/bookings/${r.booking.id}`} className="row between" style={{ textDecoration: 'none' }}>
      <div>
        <strong>{r.barberName}</strong>
        <p className="small muted">{fmtDay(r.booking.startsAt)}, {fmtTime(r.booking.startsAt)}. {r.booking.serviceName}</p>
      </div>
      {cta ? <span className="btn btn-small">{cta}</span> : <OutcomeBadge outcome={r.outcome} upcoming={r.booking.startsAt.getTime() > now} />}
    </Link>
  );

  return (
    <main className="page stack-l">
      <h1>Mis horas</h1>
      <PushToggle audience="customer" />

      {toConfirm.length > 0 && (
        <section className="stack">
          <h2 style={{ fontSize: 'var(--text-l)' }}>¿Te atendieron?</h2>
          <div className="panel attention divided" style={{ paddingBlock: 0 }}>{toConfirm.map((r) => <Item key={r.booking.id} r={r} cta="Confirmar" />)}</div>
        </section>
      )}

      {toReview.length > 0 && (
        <section className="stack">
          <h2 style={{ fontSize: 'var(--text-l)' }}>Deja tu reseña</h2>
          <div className="panel divided" style={{ paddingBlock: 0 }}>{toReview.map((r) => <Item key={r.booking.id} r={r} cta="Reseñar" />)}</div>
        </section>
      )}

      <section className="stack">
        <h2 style={{ fontSize: 'var(--text-l)' }}>Próximas</h2>
        {upcoming.length === 0 ? (
          <div className="stack">
            <p className="muted">No tienes horas reservadas.</p>
            <Link href="/" className="btn btn-quiet">Buscar barbero</Link>
          </div>
        ) : (
          <div className="panel divided" style={{ paddingBlock: 0 }}>{upcoming.map((r) => <Item key={r.booking.id} r={r} />)}</div>
        )}
      </section>

      {past.length > 0 && (
        <section className="stack">
          <h2 style={{ fontSize: 'var(--text-l)' }}>Anteriores</h2>
          <div className="divided">{past.map((r) => <Item key={r.booking.id} r={r} />)}</div>
        </section>
      )}
    </main>
  );
}
