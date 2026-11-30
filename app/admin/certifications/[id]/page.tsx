import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { desc, eq } from 'drizzle-orm';
import { requireAdmin } from '@/lib/auth/session';
import { reviewCertificationAction } from '@/lib/actions/admin';
import { db } from '@/lib/db/client';
import { barbers, certificationApplications, portfolioItems } from '@/lib/db/schema';
import { ActionForm, Submit } from '@/app/_components/form';
import { RUBRIC } from '@/app/_components/rubric';

export const metadata: Metadata = { title: 'Revisar postulación' };

export default async function ReviewApplication({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [app] = await db
    .select({ app: certificationApplications, barber: barbers })
    .from(certificationApplications)
    .innerJoin(barbers, eq(barbers.id, certificationApplications.barberId))
    .where(eq(certificationApplications.id, id))
    .limit(1);
  if (!app) notFound();
  const photos = await db
    .select({ id: portfolioItems.id, caption: portfolioItems.caption })
    .from(portfolioItems)
    .where(eq(portfolioItems.barberId, app.barber.id))
    .orderBy(desc(portfolioItems.createdAt));

  return (
    <main className="page stack-l">
      <Link href="/admin" className="small muted">Revisión</Link>
      <div className="stack" style={{ gap: 'var(--space-2)' }}>
        <h1 style={{ fontSize: 'var(--text-xl)' }}>{app.barber.displayName}</h1>
        <p className="muted">{app.barber.commune}, {photos.length} fotos</p>
      </div>

      <div className="gallery">
        {photos.map((p) => (
          <a key={p.id} href={`/api/photos/${p.id}`} target="_blank" rel="noreferrer">
            <img src={`/api/photos/${p.id}`} alt={p.caption || 'Corte'} loading="lazy" />
          </a>
        ))}
      </div>

      {app.app.status !== 'pending' ? (
        <p className="notice">Esta postulación ya se revisó.</p>
      ) : (
        <ActionForm action={reviewCertificationAction} hidden={{ applicationId: app.app.id }}>
          {RUBRIC.map((c) => (
            <fieldset key={c.key} className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 'var(--space-2)' }}>
              <legend><strong>{c.label}</strong> <span className="small muted">{c.description}</span></legend>
              <div className="seg" style={{ display: 'flex', gap: 'var(--space-2)' }}>
                {c.levels.map((label, i) => (
                  <label key={i} title={label}>
                    <input type="radio" name={c.key} value={i + 1} required />
                    <span>{i + 1}</span>
                  </label>
                ))}
              </div>
              <p className="small muted">1: {c.levels[0]}. 2: {c.levels[1]}. 3: {c.levels[2]}.</p>
            </fieldset>
          ))}
          <div className="field">
            <label htmlFor="notes">Comentario para el barbero</label>
            <textarea id="notes" name="notes" maxLength={1000} placeholder="Qué está bien y qué mejorar. Lo ve si no se aprueba." />
          </div>
          <p className="small muted">Se certifica con 9 puntos o más y ningún criterio en 1.</p>
          <Submit className="btn btn-block">Guardar revisión</Submit>
        </ActionForm>
      )}
    </main>
  );
}
