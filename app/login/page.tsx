import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentUser, safeNext } from '@/lib/auth/session';
import { canSimulate } from '@/lib/auth/whatsapp-login';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Entrar' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const user = await currentUser();
  if (user?.name) redirect(next);
  if (user) redirect(`/login/name?next=${encodeURIComponent(next)}`);
  return (
    <main className="page stack-l">
      <div className="stack">
        <h1>Entrar</h1>
        <p className="lead">Con tu WhatsApp. Sin contraseñas.</p>
      </div>
      <LoginForm next={next} simulate={canSimulate()} />
    </main>
  );
}
