import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Archivo } from 'next/font/google';
import { currentUser } from '@/lib/auth/session';
import { BladeIcon } from './_components/icons';
import { ServiceWorkerRegister } from './_components/sw-register';
import { TabBar } from './_components/tabbar';
import './globals.css';

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Filo — barberos con reseñas reales', template: '%s · Filo' },
  description: 'Encuentra un barbero, reserva tu hora y lee reseñas de clientes que de verdad se cortaron con él.',
  applicationName: 'Filo',
  appleWebApp: { capable: true, title: 'Filo', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#f3f4f1',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="es-CL" className={archivo.variable}>
      <body>
        <header className="topbar">
          <div className="topbar-inner">
            <Link href="/" className="wordmark"><BladeIcon />Filo</Link>
            {user ? (
              <Link href="/account" className="small muted">{user.name ?? 'Mi cuenta'}</Link>
            ) : (
              <Link href="/login" className="btn btn-quiet btn-small">Entrar</Link>
            )}
          </div>
        </header>
        {children}
        <TabBar isBarber={user?.barber != null} isAdmin={user?.isAdmin ?? false} />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
