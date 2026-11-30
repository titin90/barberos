import { cookies } from 'next/headers';
import { LOGIN_COOKIE, pollLogin } from '@/lib/auth/whatsapp-login';
import { startSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

/** La pantalla de login pregunta aquí cada pocos segundos si ya llegó el WhatsApp. */
export async function POST() {
  const jar = await cookies();
  const r = await pollLogin(jar.get(LOGIN_COOKIE)?.value);
  if (r.status !== 'ok') return Response.json({ status: r.status });
  jar.delete(LOGIN_COOKIE);
  await startSession(r.userId);
  return Response.json({ status: 'ok', needsName: r.needsName });
}
