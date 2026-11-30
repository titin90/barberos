import { timingSafeEqual } from 'node:crypto';
import { runScheduledNotifications } from '@/lib/notify/events';
import { cleanupLoginRequests } from '@/lib/auth/whatsapp-login';

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!secret || given.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

/** Lo llama un programador externo (cron de Vercel, GitHub Actions o cron-job.org) cada ~10 minutos. */
export async function GET(req: Request) {
  if (!authorized(req)) return new Response('No autorizado', { status: 401 });
  const [result] = await Promise.all([runScheduledNotifications(), cleanupLoginRequests()]);
  return Response.json(result);
}
