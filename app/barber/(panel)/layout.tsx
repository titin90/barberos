import { requireBarber } from '@/lib/auth/session';
import { SubNav } from './subnav';

export default async function BarberLayout({ children }: { children: React.ReactNode }) {
  await requireBarber('/barber');
  return (
    <main className="page">
      <SubNav />
      {children}
    </main>
  );
}
