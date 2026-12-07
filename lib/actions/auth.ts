'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { canSimulate, LOGIN_COOKIE, LOGIN_TTL_MIN, simulateVerified, startLogin, whatsappLink } from '@/lib/auth/whatsapp-login';
import { currentUser, endSession, safeNext, startSession } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { users } from '@/lib/db/schema';
import { normalizeChileMobile } from '@/lib/domain/phone';
import { firstError, formObject, type FormState } from './form';

export type LoginStart = { token: string; waUrl: string | null } | { error: string };

/** Sin código: entra con el celular. Solo para cuando WhatsApp no está configurado. */
export async function phoneLoginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const phone = normalizeChileMobile(String(fd.get('phone') ?? ''));
  if (!phone) return { error: 'Escribe un celular chileno, por ejemplo 9 1234 5678.' };
  const next = safeNext(fd.get('next'));
  const [user] = await db.insert(users).values({ phoneE164: phone })
    .onConflictDoUpdate({ target: users.phoneE164, set: { phoneE164: phone } })
    .returning({ id: users.id, name: users.name });
  await startSession(user!.id);
  redirect(user!.name ? next : `/login/name?next=${encodeURIComponent(next)}`);
}

export async function startLoginAction(): Promise<LoginStart> {
  const { token, cookie } = await startLogin();
  (await cookies()).set(LOGIN_COOKIE, cookie, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: LOGIN_TTL_MIN * 60,
  });
  const waUrl = whatsappLink(token);
  if (!waUrl && !canSimulate()) return { error: 'El ingreso por WhatsApp no está configurado.' };
  return { token, waUrl };
}

/** Solo pruebas: hace como si el teléfono hubiera mandado el WhatsApp. */
export async function simulateWhatsAppAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!canSimulate()) return { error: 'No disponible.' };
  const phone = normalizeChileMobile(String(fd.get('phone') ?? ''));
  if (!phone) return { error: 'Escribe un celular chileno, por ejemplo 9 1234 5678.' };
  const ok = await simulateVerified((await cookies()).get(LOGIN_COOKIE)?.value, phone);
  return ok ? { ok: 'Mensaje simulado.' } : { error: 'El código venció. Empieza de nuevo.' };
}

const nameSchema = z.object({ name: z.string().trim().min(1, 'Escribe tu nombre.').max(60, 'Máximo 60 caracteres.') });

export async function saveNameAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect('/login');
  const parsed = nameSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  await db.update(users).set({ name: parsed.data.name }).where(eq(users.id, user.id));
  redirect(safeNext(fd.get('next')));
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect('/');
}
