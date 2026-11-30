'use server';

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { currentUser } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { pushSubscriptions } from '@/lib/db/schema';
import { isAllowedPushEndpoint } from '@/lib/domain/push-endpoint';

const subSchema = z.object({
  endpoint: z.string().max(1000).refine(isAllowedPushEndpoint),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

export async function savePushSubscription(input: unknown): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  const parsed = subSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { endpoint, keys } = parsed.data;
  // El mismo equipo puede pasar a otra cuenta: el endpoint queda con el último usuario.
  await db.insert(pushSubscriptions).values({ userId: user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId: user.id, p256dh: keys.p256dh, auth: keys.auth } });
  return { ok: true };
}

export async function removePushSubscription(endpoint: unknown): Promise<void> {
  const user = await currentUser();
  const e = z.string().max(1000).safeParse(endpoint);
  if (!user || !e.success) return;
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, e.data), eq(pushSubscriptions.userId, user.id)));
}
