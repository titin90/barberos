import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { logoutAction } from '@/lib/actions/auth';
import { customerStrikes } from '@/lib/data/bookings';
import { formatPhone } from '@/lib/domain/phone';
import { DEFAULT_POLICY } from '@/lib/domain/policy';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Cuenta' };

export default async function AccountPage() {
  const user = await requireUser('/account');
  const strikes = await customerStrikes(user.id);
  return (
    <main className="page stack-l">
      <div className="stack" style={{ gap: 'var(--space-2)' }}>
        <h1>{user.name}</h1>
        <p className="muted">{formatPhone(user.phoneE164)}</p>
      </div>

      <section className="panel stack">
        <h3>Tus faltas</h3>
        <p>
          {strikes.recentStrikes === 0
            ? 'No tienes faltas. Bien.'
            : `${strikes.recentStrikes} de ${DEFAULT_POLICY.strikes.threshold} en los últimos ${DEFAULT_POLICY.strikes.windowDays} días.`}
        </p>
        <p className="small muted">Cuentan como falta no llegar a una hora o cancelar con menos de 24 horas. Con 3 no puedes reservar hasta que bajen.</p>
      </section>

      <div className="stack">
        <Link href="/login/name?next=/account" className="btn btn-quiet">Cambiar mi nombre</Link>
        {user.barber && <Link href={`/b/${user.barber.slug}`} className="btn btn-quiet">Ver mi perfil público</Link>}
        <form action={logoutAction}>
          <button type="submit" className="btn btn-quiet btn-block">Cerrar sesión</button>
        </form>
      </div>
    </main>
  );
}
