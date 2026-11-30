const BASE = 'http://internal.invalid';

/**
 * Solo rutas internas para ?next=. Los navegadores leen "/\evil.com" como
 * "//evil.com", así que se rechazan barras invertidas y caracteres de control
 * y se comprueba que la URL resuelta siga en el mismo origen.
 */
export function safeNext(next: unknown, fallback = '/'): string {
  if (typeof next !== 'string' || !next.startsWith('/') || /[\\\x00-\x1f]/.test(next)) return fallback;
  try {
    const u = new URL(next, BASE);
    return u.origin === BASE ? u.pathname + u.search + u.hash : fallback;
  } catch {
    return fallback;
  }
}
