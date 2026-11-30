import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="page stack">
      <h1>No encontramos esta página</h1>
      <p className="muted">Puede que el link esté mal escrito o que el barbero haya ocultado su perfil.</p>
      <Link href="/" className="btn">Buscar barberos</Link>
    </main>
  );
}
