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
    if (u.origin !== BASE) return fallback;
    // Se valida lo que se devuelve: "/.//evil.com" se normaliza a "//evil.com".
    const out = u.pathname + u.search + u.hash;
    return out.startsWith('/') && !out.startsWith('//') && !out.startsWith('/\\') ? out : fallback;
  } catch {
    return fallback;
  }
}
