import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/session';
import { createBarberAction } from '@/lib/actions/barber';
import { ActionForm, Submit } from '@/app/_components/form';
import { ProfileFields } from '../profile-fields';

export const metadata: Metadata = { title: 'Crear perfil de barbero' };

export default async function StartPage() {
  const user = await requireUser('/barber/start');
  if (user.barber) redirect('/barber');
  return (
    <main className="page stack-l">
      <div className="stack">
        <h1>Tu perfil de barbero</h1>
        <p className="lead">Tus clientes reservan contigo aquí y cada corte confirmado suma una reseña verificada.</p>
      </div>
      <ActionForm action={createBarberAction}>
        <ProfileFields lockSlugToName defaults={{ displayName: user.name ?? '', slug: '', commune: '', address: '', instagram: '', bio: '' }} />
        <Submit className="btn btn-block" pendingText="Creando…">Crear perfil</Submit>
      </ActionForm>
    </main>
  );
}
