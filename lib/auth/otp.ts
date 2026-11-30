import 'server-only';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { otpCodes, users } from '@/lib/db/schema';
import { sendCode } from './sender';

const TTL_MS = 10 * 60_000;
const MAX_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

function hash(phone: string, code: string): string {
  return createHmac('sha256', process.env.SESSION_SECRET ?? '').update(`${phone}:${code}`).digest('hex');
}

export type RequestResult = { ok: true; devCode: string | null } | { ok: false; error: 'rate_limited' | 'send_failed' };

export async function requestCode(phone: string): Promise<RequestResult> {
  const [recent] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(otpCodes)
    .where(and(eq(otpCodes.phoneE164, phone), gt(otpCodes.createdAt, new Date(Date.now() - 3_600_000))));
  if ((recent?.n ?? 0) >= MAX_PER_HOUR) return { ok: false, error: 'rate_limited' };

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await db.insert(otpCodes).values({ phoneE164: phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + TTL_MS) });
  const sent = await sendCode(phone, code);
  if (!sent.ok) return { ok: false, error: 'send_failed' };
  return { ok: true, devCode: sent.devCode };
}

export type VerifyResult = { ok: true; userId: string; isNew: boolean } | { ok: false; error: 'invalid' | 'expired' | 'too_many_attempts' };

export async function verifyCode(phone: string, code: string): Promise<VerifyResult> {
  const [row] = await db
    .select()
    .from(otpCodes)
    .where(and(eq(otpCodes.phoneE164, phone), isNull(otpCodes.consumedAt)))
    .orderBy(desc(otpCodes.createdAt))
    .limit(1);
  if (!row || row.expiresAt.getTime() < Date.now()) return { ok: false, error: 'expired' };
  // El intento se descuenta antes de comparar y en una sola sentencia: con peticiones
  // en paralelo, leer y después incrementar dejaría probar más de MAX_ATTEMPTS códigos.
  const reserved = await db
    .update(otpCodes)
    .set({ attempts: sql`${otpCodes.attempts} + 1` })
    .where(and(eq(otpCodes.id, row.id), lt(otpCodes.attempts, MAX_ATTEMPTS), isNull(otpCodes.consumedAt)))
    .returning({ id: otpCodes.id });
  if (reserved.length === 0) return { ok: false, error: 'too_many_attempts' };

  const expected = Buffer.from(row.codeHash, 'hex');
  const given = Buffer.from(hash(phone, code), 'hex');
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { ok: false, error: 'invalid' };

  // El UPDATE condicionado evita que dos envíos simultáneos del mismo código abran dos sesiones.
  const consumed = await db
    .update(otpCodes)
    .set({ consumedAt: new Date() })
    .where(and(eq(otpCodes.id, row.id), isNull(otpCodes.consumedAt)))
    .returning({ id: otpCodes.id });
  if (consumed.length === 0) return { ok: false, error: 'expired' };

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.phoneE164, phone)).limit(1);
  if (existing[0]) return { ok: true, userId: existing[0].id, isNew: false };
  const [created] = await db
    .insert(users)
    .values({ phoneE164: phone })
    .onConflictDoUpdate({ target: users.phoneE164, set: { phoneE164: phone } })
    .returning({ id: users.id });
  return { ok: true, userId: created!.id, isNew: true };
}
