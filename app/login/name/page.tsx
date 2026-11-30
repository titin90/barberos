import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentUser, safeNext } from '@/lib/auth/session';
import { NameForm } from './name-form';

export const metadata: Metadata = { title: 'Tu nombre' };

export default async function NamePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return (
    <main className="page stack-l">
      <div className="stack">
        <h1>¿Cómo te llamas?</h1>
        <p className="lead">Así te ve el barbero en su agenda. En tus reseñas solo aparece tu primer nombre.</p>
      </div>
      <NameForm next={next} defaultName={user.name ?? ''} />
    </main>
  );
}
