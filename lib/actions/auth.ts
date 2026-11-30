'use server';

import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { requestCode, verifyCode } from '@/lib/auth/otp';
import { currentUser, endSession, safeNext, startSession } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { users } from '@/lib/db/schema';
import { normalizeChileMobile } from '@/lib/domain/phone';
import { firstError, formObject, type FormState } from './form';

export async function requestCodeAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const phone = normalizeChileMobile(String(fd.get('phone') ?? ''));
  if (!phone) return { error: 'Escribe un celular chileno, por ejemplo 9 1234 5678.' };
  const r = await requestCode(phone);
  if (!r.ok) {
    return { error: r.error === 'rate_limited' ? 'Pediste muchos códigos. Espera una hora e intenta de nuevo.' : 'No pudimos enviar el código. Intenta en unos minutos.' };
  }
  return { step: 'code', phone, ...(r.devCode ? { devCode: r.devCode } : {}) };
}

export async function verifyCodeAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const phone = normalizeChileMobile(String(fd.get('phone') ?? ''));
  const code = String(fd.get('code') ?? '').replace(/\D/g, '');
  const next = safeNext(fd.get('next'));
  if (!phone) return { error: 'Vuelve a escribir tu celular.' };
  if (code.length !== 6) return { step: 'code', phone, error: 'El código tiene 6 dígitos.' };
  const r = await verifyCode(phone, code);
  if (!r.ok) {
    const msg = { invalid: 'El código no coincide.', expired: 'El código venció. Pide uno nuevo.', too_many_attempts: 'Demasiados intentos. Pide un código nuevo.' }[r.error];
    return { step: r.error === 'invalid' ? 'code' : 'phone', phone, error: msg };
  }
  await startSession(r.userId);
  const [u] = await db.select({ name: users.name }).from(users).where(eq(users.id, r.userId));
  redirect(u?.name ? next : `/login/name?next=${encodeURIComponent(next)}`);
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

/** Un solo estado para los dos pasos: así el formulario siempre muestra el paso más reciente. */
export async function loginAction(prev: FormState, fd: FormData): Promise<FormState> {
  if (fd.get('intent') !== 'verify') return requestCodeAction(prev, fd);
  const r = await verifyCodeAction(prev, fd);
  return r?.step === 'code' && prev?.devCode ? { ...r, devCode: prev.devCode } : r;
}
