import 'server-only';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { and, eq, gt, isNull, lt } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { loginRequests, users } from '@/lib/db/schema';
import { loginMessage, makeToken } from '@/lib/domain/login-token';
import { pgCode } from '@/lib/actions/form';

export const LOGIN_COOKIE = 'login_req';
export const LOGIN_TTL_MIN = 10;

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

export function whatsappNumber(): string | null {
  const n = process.env.WHATSAPP_NUMBER?.replace(/\D/g, '');
  return n ? n : null;
}

/** Fuera de producción (o con LOGIN_DEV_SIMULATE=1) se puede simular el mensaje. */
export function canSimulate(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.LOGIN_DEV_SIMULATE === '1';
}

export function whatsappLink(token: string): string | null {
  const n = whatsappNumber();
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(loginMessage(token))}` : null;
}

/** Crea la solicitud. La cookie (id.secreto) amarra el login al navegador que lo pidió. */
export async function startLogin(): Promise<{ token: string; cookie: string }> {
  const secret = randomBytes(24).toString('base64url');
  for (let attempt = 0; attempt < 5; attempt++) {
    const token = makeToken((max) => randomInt(0, max));
    try {
      const [row] = await db.insert(loginRequests).values({
        secretHash: sha256(secret),
        token,
        expiresAt: new Date(Date.now() + LOGIN_TTL_MIN * 60_000),
      }).returning({ id: loginRequests.id });
      return { token, cookie: `${row!.id}.${secret}` };
    } catch (e) {
      if (pgCode(e) !== '23505') throw e;
    }
  }
  throw new Error('No se pudo generar un código único');
}

async function requestFromCookie(cookie: string | undefined) {
  const [id, secret] = (cookie ?? '').split('.');
  if (!id || !secret || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const [row] = await db.select().from(loginRequests).where(eq(loginRequests.id, id)).limit(1);
  if (!row) return null;
  const a = Buffer.from(row.secretHash, 'hex');
  const b = Buffer.from(sha256(secret), 'hex');
  return a.length === b.length && timingSafeEqual(a, b) ? row : null;
}

export type PollResult =
  | { status: 'pending' }
  | { status: 'expired' }
  | { status: 'ok'; userId: string; needsName: boolean };

export async function pollLogin(cookie: string | undefined): Promise<PollResult> {
  const row = await requestFromCookie(cookie);
  if (!row || row.consumedAt) return { status: 'expired' };
  if (!row.verifiedAt || !row.phoneE164) {
    return row.expiresAt.getTime() < Date.now() ? { status: 'expired' } : { status: 'pending' };
  }
  // Solo una pestaña consume la solicitud.
  const consumed = await db.update(loginRequests).set({ consumedAt: new Date() })
    .where(and(eq(loginRequests.id, row.id), isNull(loginRequests.consumedAt))).returning({ id: loginRequests.id });
  if (consumed.length === 0) return { status: 'expired' };

  const [user] = await db.insert(users).values({ phoneE164: row.phoneE164 })
    .onConflictDoUpdate({ target: users.phoneE164, set: { phoneE164: row.phoneE164 } })
    .returning({ id: users.id, name: users.name });
  return { status: 'ok', userId: user!.id, needsName: !user!.name };
}

/** El mensaje llegó: el remitente de WhatsApp es el teléfono verificado. */
export async function markVerified(token: string, phone: string): Promise<boolean> {
  const rows = await db.update(loginRequests)
    .set({ phoneE164: phone, verifiedAt: new Date() })
    .where(and(eq(loginRequests.token, token), isNull(loginRequests.verifiedAt), gt(loginRequests.expiresAt, new Date())))
    .returning({ id: loginRequests.id });
  return rows.length > 0;
}

/** Simulación para pruebas: verifica la solicitud de este navegador con el teléfono dado. */
export async function simulateVerified(cookie: string | undefined, phone: string): Promise<boolean> {
  const row = await requestFromCookie(cookie);
  return row ? markVerified(row.token, phone) : false;
}

export async function tokenForCookie(cookie: string | undefined): Promise<string | null> {
  const row = await requestFromCookie(cookie);
  return row && !row.verifiedAt && row.expiresAt.getTime() > Date.now() ? row.token : null;
}

export async function cleanupLoginRequests(): Promise<void> {
  const dayAgo = new Date(Date.now() - 86_400_000);
  await db.delete(loginRequests).where(lt(loginRequests.createdAt, dayAgo));
}
