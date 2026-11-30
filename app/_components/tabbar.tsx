'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ScissorsIcon, SearchIcon, ShieldIcon, TicketIcon, UserIcon } from './icons';

export function TabBar({ isBarber, isAdmin }: { isBarber: boolean; isAdmin: boolean }) {
  const path = usePathname();
  const tabs = [
    { href: '/', label: 'Explorar', icon: <SearchIcon />, match: (p: string) => p === '/' || p.startsWith('/b/') },
    { href: '/bookings', label: 'Mis horas', icon: <TicketIcon />, match: (p: string) => p.startsWith('/bookings') },
    { href: '/barber', label: isBarber ? 'Mi agenda' : 'Soy barbero', icon: <ScissorsIcon />, match: (p: string) => p.startsWith('/barber') },
    ...(isAdmin ? [{ href: '/admin', label: 'Revisión', icon: <ShieldIcon />, match: (p: string) => p.startsWith('/admin') }] : []),
    { href: '/account', label: 'Cuenta', icon: <UserIcon />, match: (p: string) => p.startsWith('/account') || p.startsWith('/login') },
  ];
  return (
    <nav className="tabbar" aria-label="Principal">
      <ul>
        {tabs.map((t) => (
          <li key={t.href}>
            <Link href={t.href} aria-current={t.match(path) ? 'page' : undefined}>
              {t.icon}
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
