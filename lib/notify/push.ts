import 'server-only';
import { eq, inArray } from 'drizzle-orm';
import * as webpush from 'web-push';
import { db } from '@/lib/db/client';
import { pushSubscriptions } from '@/lib/db/schema';
import { isAllowedPushEndpoint } from '@/lib/domain/push-endpoint';

export interface PushMessage {
  readonly title: string;
  readonly body: string;
  /** Ruta interna que se abre al tocar el aviso. */
  readonly url: string;
}

let configured: boolean | null = null;
function ready(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    console.warn('[push] sin llaves VAPID: los avisos están apagados');
    return (configured = false);
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? 'mailto:avisos@example.com', pub, priv);
  return (configured = true);
}

/** Manda a todos los equipos del usuario. Nunca lanza: un aviso fallido no rompe la acción que lo gatilló. */
export async function sendToUser(userId: string, msg: PushMessage): Promise<number> {
  if (!ready()) return 0;
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  const dead: string[] = [];
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    if (!isAllowedPushEndpoint(s.endpoint)) { dead.push(s.id); return; }
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 60 * 60 * 6 });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // 404/410: el navegador anuló la suscripción (desinstaló la app o quitó el permiso).
      if (status === 404 || status === 410) dead.push(s.id);
      else console.error(`[push] falló el envío (${status ?? 'sin código'})`);
    }
  }));
  if (dead.length > 0) await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, dead));
  return sent;
}
