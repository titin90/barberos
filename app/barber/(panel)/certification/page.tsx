import type { Metadata } from 'next';
import { desc, eq, sql } from 'drizzle-orm';
import { requireBarber } from '@/lib/auth/session';
import { applyCertificationAction } from '@/lib/actions/barber';
import { db } from '@/lib/db/client';
import { certificationApplications, portfolioItems } from '@/lib/db/schema';
import { canApply, expiresAt, MIN_PORTFOLIO_ITEMS, REAPPLY_AFTER_DAYS } from '@/lib/domain/certification';
import { fmtDate } from '@/app/_components/format';
import { ActionForm, Submit } from '@/app/_components/form';
import { Seal } from '@/app/_components/seal';
import { RUBRIC } from '@/app/_components/rubric';

export const metadata: Metadata = { title: 'Sello' };

export default async function CertificationPage() {
  const { barber } = await requireBarber('/barber/certification');
  const [apps, [count]] = await Promise.all([
    db.select().from(certificationApplications).where(eq(certificationApplications.barberId, barber.id)).orderBy(desc(certificationApplications.createdAt)),
    db.select({ n: sql<number>`count(*)::int` }).from(portfolioItems).where(eq(portfolioItems.barberId, barber.id)),
  ]);
  const photos = count?.n ?? 0;
  const latest = apps[0];
  const lastRejected = apps.find((a) => a.status === 'rejected');
  const pending = latest?.status === 'pending';
  const certified = latest?.status === 'certified' && latest.reviewedAt !== null && expiresAt(latest.reviewedAt) > new Date();
  const allowed = !pending && !certified && canApply(photos, lastRejected?.reviewedAt ?? null, new Date());

  return (
    <div className="stack-l">
      <div className="row" style={{ gap: 'var(--space-4)' }}>
        <Seal big />
        <div>
          <h1 style={{ fontSize: 'var(--text-xl)' }}>Sello de certificado</h1>
          <p className="muted small">Lo da un barbero de referencia después de revisar tus fotos.</p>
        </div>
      </div>

      {certified && latest?.reviewedAt && (
        <p className="notice">Estás certificado hasta el {fmtDate(expiresAt(latest.reviewedAt))}. El sello aparece junto a tu nombre.</p>
      )}
      {pending && <p className="notice">Tu postulación está en revisión. Te avisamos cuando tengamos resultado.</p>}
      {latest?.status === 'rejected' && latest.reviewedAt && (
        <div className="notice notice-error stack" style={{ gap: 'var(--space-2)' }}>
          <p>Esta vez no se aprobó. Puedes volver a postular {REAPPLY_AFTER_DAYS} días después de la revisión.</p>
          {latest.notes && <p><strong>Comentario:</strong> {latest.notes}</p>}
        </div>
      )}

      <section className="stack">
        <h2 style={{ fontSize: 'var(--text-l)' }}>Qué se revisa</h2>
        <div className="divided">
          {RUBRIC.map((c) => (
            <div key={c.key}>
              <strong>{c.label}</strong>
              <p className="small muted">{c.description}</p>
            </div>
          ))}
        </div>
        <p className="small muted">Cada criterio va de 1 a 3. Se certifica con 9 puntos o más y ningún criterio en 1. El sello dura 12 meses y se pierde con 3 faltas en 90 días.</p>
      </section>

      {!pending && !certified && (
        <ActionForm action={applyCertificationAction}>
          {photos < MIN_PORTFOLIO_ITEMS && <p className="muted">Te faltan {MIN_PORTFOLIO_ITEMS - photos} fotos para postular.</p>}
          <Submit className={allowed ? 'btn btn-block' : 'btn btn-quiet btn-block'}>Postular al sello</Submit>
        </ActionForm>
      )}
    </div>
  );
}
