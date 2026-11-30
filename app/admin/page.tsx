import type { Metadata } from 'next';
import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { requireAdmin } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { barbers, certificationApplications } from '@/lib/db/schema';
import { disputedBookings } from '@/lib/data/bookings';
import { formatPhone } from '@/lib/domain/phone';
import { fmtDate, fmtDay, fmtTime } from '@/app/_components/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Revisión' };

export default async function AdminPage() {
  await requireAdmin();
  const [queue, disputes] = await Promise.all([
    db
      .select({ id: certificationApplications.id, createdAt: certificationApplications.createdAt, name: barbers.displayName, commune: barbers.commune })
      .from(certificationApplications)
      .innerJoin(barbers, eq(barbers.id, certificationApplications.barberId))
      .where(eq(certificationApplications.status, 'pending'))
      .orderBy(asc(certificationApplications.createdAt)),
    disputedBookings(),
  ]);

  return (
    <main className="page stack-l">
      <h1>Revisión</h1>

      <section className="stack">
        <h2 style={{ fontSize: 'var(--text-l)' }}>Postulaciones al sello</h2>
        {queue.length === 0 ? (
          <p className="muted">No hay postulaciones pendientes.</p>
        ) : (
          <div className="panel divided" style={{ paddingBlock: 0 }}>
            {queue.map((q) => (
              <Link key={q.id} href={`/admin/certifications/${q.id}`} className="row between" style={{ textDecoration: 'none' }}>
                <div>
                  <strong>{q.name}</strong>
                  <p className="small muted">{q.commune}, postuló el {fmtDate(q.createdAt)}</p>
                </div>
                <span className="btn btn-small">Revisar</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="stack">
        <h2 style={{ fontSize: 'var(--text-l)' }}>Citas en disputa</h2>
        <p className="small muted">Barbero y cliente dijeron cosas distintas. No generan reseña ni falta; sirven para detectar patrones.</p>
        {disputes.length === 0 ? (
          <p className="muted">No hay disputas.</p>
        ) : (
          <div className="divided">
            {disputes.map((d) => (
              <div key={d.booking.id} className="stack" style={{ gap: 'var(--space-1)' }}>
                <strong>{d.barberName} con {d.customerName}</strong>
                <p className="small muted">{fmtDay(d.booking.startsAt)}, {fmtTime(d.booking.startsAt)}. {d.booking.serviceName}</p>
                <p className="small">
                  Barbero: {d.booking.barberCheck === 'attended' ? 'vino' : 'no vino'}. Cliente: {d.booking.customerCheck === 'attended' ? 'me atendió' : 'no me atendió'}.
                </p>
                <p className="small muted">Cliente: {formatPhone(d.customerPhone)}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
