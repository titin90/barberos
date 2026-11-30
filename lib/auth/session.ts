import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { jwtVerify, SignJWT } from 'jose';
import { db } from '@/lib/db/client';
import { barbers, users } from '@/lib/db/schema';

const COOKIE = 'session';
const MAX_AGE_S = 60 * 24 * 60 * 60;

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET debe tener al menos 32 caracteres');
  return new TextEncoder().encode(s);
}

export async function startSession(userId: string): Promise<void> {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_S}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_S,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

async function sessionUserId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

export interface CurrentUser {
  readonly id: string;
  readonly phoneE164: string;
  readonly name: string | null;
  readonly isAdmin: boolean;
  readonly barber: { readonly id: string; readonly slug: string; readonly displayName: string; readonly published: boolean } | null;
}

export function isAdminPhone(phone: string): boolean {
  return (process.env.ADMIN_PHONES ?? '').split(',').map((p) => p.trim()).filter(Boolean).includes(phone);
}

export const currentUser = cache(async (): Promise<CurrentUser | null> => {
  const id = await sessionUserId();
  if (!id) return null;
  const rows = await db
    .select({ user: users, barber: { id: barbers.id, slug: barbers.slug, displayName: barbers.displayName, published: barbers.published } })
    .from(users)
    .leftJoin(barbers, eq(barbers.userId, users.id))
    .where(eq(users.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.user.id,
    phoneE164: row.user.phoneE164,
    name: row.user.name,
    isAdmin: isAdminPhone(row.user.phoneE164),
    barber: row.barber,
  };
});

export async function requireUser(nextPath: string): Promise<CurrentUser> {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (!user.name) redirect(`/login/name?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function requireBarber(nextPath: string) {
  const user = await requireUser(nextPath);
  if (!user.barber) redirect('/barber/start');
  return { user, barber: user.barber };
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser('/admin');
  if (!user.isAdmin) redirect('/');
  return user;
}

/** Solo rutas internas: evita usar ?next= para mandar a la gente a otro sitio. */
export function safeNext(next: unknown, fallback = '/'): string {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}
