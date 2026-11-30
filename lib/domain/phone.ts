/** Celulares chilenos: +569 y 8 dígitos. Acepta lo que la gente escribe de verdad. */
export function normalizeChileMobile(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  const national = digits.length === 11 && digits.startsWith('56') ? digits.slice(2) : digits;
  if (national.length !== 9 || !national.startsWith('9')) return null;
  return `+56${national}`;
}

export function formatPhone(e164: string): string {
  const m = /^\+56(9)(\d{4})(\d{4})$/.exec(e164);
  return m ? `+56 ${m[1]} ${m[2]} ${m[3]}` : e164;
}
