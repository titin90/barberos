import type { z } from 'zod';

export type FormState = { readonly error?: string; readonly ok?: string; readonly devCode?: string; readonly step?: string; readonly phone?: string } | null;

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Revisa los datos.';
}

export function formObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === 'string') out[k] = v;
  return out;
}

/** Postgres: violación de UNIQUE (23505) o de EXCLUDE (23P01). Se busca en la cadena de causas. */
export function pgCode(e: unknown): string | null {
  let cur: unknown = e;
  for (let i = 0; i < 5 && cur && typeof cur === 'object'; i++) {
    const code = (cur as { code?: unknown }).code;
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return code;
    cur = (cur as { cause?: unknown }).cause;
  }
  return null;
}
