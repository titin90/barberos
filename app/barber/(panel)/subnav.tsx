'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/barber', label: 'Agenda' },
  { href: '/barber/services', label: 'Servicios' },
  { href: '/barber/hours', label: 'Horario' },
  { href: '/barber/portfolio', label: 'Fotos' },
  { href: '/barber/profile', label: 'Perfil' },
  { href: '/barber/certification', label: 'Sello' },
];

export function SubNav() {
  const path = usePathname();
  return (
    <nav className="subnav chips" aria-label="Panel del barbero">
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} className="chip" aria-current={path === i.href ? 'true' : undefined}>{i.label}</Link>
      ))}
    </nav>
  );
}
