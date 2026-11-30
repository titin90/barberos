import type { Metadata } from 'next';
import { desc, eq } from 'drizzle-orm';
import { requireBarber } from '@/lib/auth/session';
import { removePhotoAction } from '@/lib/actions/barber';
import { MAX_PHOTOS } from '@/lib/images';
import { db } from '@/lib/db/client';
import { portfolioItems } from '@/lib/db/schema';
import { MIN_PORTFOLIO_ITEMS } from '@/lib/domain/certification';
import { PhotoUpload } from './upload';

export const metadata: Metadata = { title: 'Fotos' };

export default async function PortfolioPage() {
  const { barber } = await requireBarber('/barber/portfolio');
  const photos = await db
    .select({ id: portfolioItems.id, caption: portfolioItems.caption })
    .from(portfolioItems)
    .where(eq(portfolioItems.barberId, barber.id))
    .orderBy(desc(portfolioItems.createdAt));

  return (
    <div className="stack-l">
      <div className="stack" style={{ gap: 'var(--space-2)' }}>
        <h1 style={{ fontSize: 'var(--text-xl)' }}>Fotos</h1>
        <p className="muted">
          Solo cortes tuyos, con buena luz y desde varios ángulos. Para postular al sello necesitas {MIN_PORTFOLIO_ITEMS}.
          Tienes {photos.length} de {MAX_PHOTOS}.
        </p>
      </div>

      {photos.length < MAX_PHOTOS && <PhotoUpload />}

      {photos.length > 0 && (
        <div className="photo-grid">
          {photos.map((p) => (
            <figure key={p.id}>
              <img src={`/api/photos/${p.id}`} alt={p.caption || 'Corte'} loading="lazy" />
              <form action={removePhotoAction}>
                <input type="hidden" name="photoId" value={p.id} />
                <button type="submit" aria-label="Borrar foto">×</button>
              </form>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
