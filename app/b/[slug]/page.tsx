import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser } from '@/lib/auth/session';
import { barberProfile } from '@/lib/data/barbers';
import { fmtClp, fmtDate, fmtDuration } from '@/app/_components/format';
import { RatingLine, Stars } from '@/app/_components/rating';
import { Seal } from '@/app/_components/seal';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await barberProfile((await params).slug);
  return p ? { title: `${p.barber.displayName}, barbero en ${p.barber.commune}` } : {};
}

export default async function BarberPage({ params }: Props) {
  const p = await barberProfile((await params).slug);
  if (!p) notFound();
  const { barber } = p;
  const isOwner = (await currentUser())?.barber?.id === barber.id;
  if (!barber.published && !isOwner) notFound();
  const canBook = p.services.length > 0 && p.hasHours && barber.published;

  return (
    <main className="page stack-l">
      {!barber.published && <p className="notice">Así se verá tu perfil. Todavía no está publicado: solo tú lo ves.</p>}
      <section className="stack">
        <div className="row" style={{ gap: 'var(--space-4)', alignItems: 'flex-start' }}>
          {p.certified && <Seal big />}
          <div className="stack" style={{ gap: 'var(--space-2)' }}>
            <h1 style={{ fontSize: 'var(--text-xl)' }}>{barber.displayName}</h1>
            <p className="muted">{barber.address ? `${barber.address}, ${barber.commune}` : barber.commune}</p>
            <RatingLine rating={p.rating} />
          </div>
        </div>
        {p.certified && <p className="small muted">Certificado: un barbero de referencia revisó su trabajo y lo aprobó.</p>}
        {barber.bio && <p>{barber.bio}</p>}
        {barber.instagram && (
          <a className="small" href={`https://instagram.com/${barber.instagram}`} target="_blank" rel="noopener noreferrer">@{barber.instagram} en Instagram</a>
        )}
      </section>

      {p.photos.length > 0 && (
        <section className="stack" aria-label="Trabajos">
          <div className="gallery">
            {p.photos.map((ph) => <img key={ph.id} src={`/api/photos/${ph.id}`} alt={ph.caption || `Corte de ${barber.displayName}`} loading="lazy" />)}
          </div>
        </section>
      )}

      <section className="stack">
        <h2>Servicios</h2>
        {p.services.length === 0 ? (
          <p className="muted">Este barbero todavía no publica servicios.</p>
        ) : (
          <div className="panel divided" style={{ paddingBlock: 0 }}>
            {p.services.map((s) => (
              <div key={s.id} className="service-row">
                <div>
                  <strong>{s.name}</strong>
                  <p className="small muted">{fmtDuration(s.durationMin)}{s.priceClp !== null && `, ${fmtClp(s.priceClp)}`}</p>
                </div>
                {canBook && <Link className="btn btn-small" href={`/b/${barber.slug}/book?service=${s.id}`}>Reservar</Link>}
              </div>
            ))}
          </div>
        )}
        <p className="small muted">El precio es referencial y se paga en el local.</p>
      </section>

      <section className="stack">
        <h2>Reseñas</h2>
        {p.reviews.length === 0 ? (
          <p className="muted">Todavía no tiene reseñas. Las reseñas solo las pueden dejar clientes que reservaron aquí y fueron atendidos.</p>
        ) : (
          <div className="divided">
            {p.reviews.map((r) => (
              <article key={r.id} className="review">
                <div className="row between">
                  <Stars value={r.stars} />
                  <span className="small muted">{fmtDate(r.createdAt)}</span>
                </div>
                {r.body && <p>{r.body}</p>}
                <p className="small muted">{`${r.customerName?.split(' ')[0] ?? 'Cliente'}, ${r.serviceName.toLowerCase()}`}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
