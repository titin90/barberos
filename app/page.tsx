import Link from 'next/link';
import { listBarbers, listCommunes, type BarberCard } from '@/lib/data/barbers';
import { fmtClp } from './_components/format';
import { RatingLine } from './_components/rating';
import { Seal } from './_components/seal';

export const dynamic = 'force-dynamic';

function PhotoStrip({ ids, name }: { ids: readonly string[]; name: string }) {
  if (ids.length === 0) return <div className="photo-empty" aria-hidden>{name.charAt(0)}</div>;
  const cls = ids.length === 1 ? 'photo-strip one' : ids.length === 2 ? 'photo-strip two' : 'photo-strip';
  return (
    <div className={cls}>
      {ids.map((id, i) => <img key={id} src={`/api/photos/${id}`} alt={i === 0 ? `Corte de ${name}` : ''} loading="lazy" />)}
    </div>
  );
}

function Card({ b }: { b: BarberCard }) {
  return (
    <Link href={`/b/${b.slug}`} className="barber-card">
      <PhotoStrip ids={b.photoIds} name={b.displayName} />
      <div className="stack" style={{ gap: 'var(--space-1)' }}>
        <h3>{b.displayName}{b.certified && <Seal />}</h3>
        <div className="row between">
          <RatingLine rating={b.rating} />
          <span className="small muted">{b.commune}{b.fromPriceClp !== null && `, desde ${fmtClp(b.fromPriceClp)}`}</span>
        </div>
      </div>
    </Link>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ comuna?: string }> }) {
  const { comuna } = await searchParams;
  const [list, communes] = await Promise.all([listBarbers({ commune: comuna }), listCommunes()]);

  return (
    <main className="page">
      <section className="hero">
        <h1>Tu próximo corte, con reseñas que no se compran.</h1>
        <p className="lead">Cada reseña viene de una hora reservada aquí y confirmada por el barbero y por el cliente.</p>
      </section>

      {communes.length > 1 && (
        <nav className="chips" aria-label="Filtrar por comuna">
          <Link href="/" className="chip" aria-current={!comuna ? 'true' : undefined}>Todas</Link>
          {communes.map((c) => (
            <Link key={c} href={`/?comuna=${encodeURIComponent(c)}`} className="chip" aria-current={comuna === c ? 'true' : undefined}>{c}</Link>
          ))}
        </nav>
      )}

      {list.length === 0 ? (
        <div className="panel stack">
          <h3>Todavía no hay barberos {comuna ? `en ${comuna}` : 'publicados'}.</h3>
          <p className="muted">Si cortas pelo, arma tu perfil y sé de los primeros.</p>
          <Link href="/barber" className="btn">Crear mi perfil de barbero</Link>
        </div>
      ) : (
        <div className="stack-l" style={{ marginTop: 'var(--space-5)' }}>
          {list.map((b) => <Card key={b.id} b={b} />)}
        </div>
      )}

      <p className="small muted" style={{ marginTop: 'var(--space-7)' }}>
        El sello <Seal /> lo da un barbero de referencia después de revisar el trabajo de cada uno.
      </p>
    </main>
  );
}
