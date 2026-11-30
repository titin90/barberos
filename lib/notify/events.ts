import 'server-only';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { barbers, bookings, notificationsSent, users } from '@/lib/db/schema';
import { DEFAULT_POLICY, HOUR_MS } from '@/lib/domain/policy';
import { fmtDay, fmtTime } from '@/app/_components/format';
import { sendToUser } from './push';

async function bookingWithPeople(bookingId: string) {
  const [r] = await db
    .select({ booking: bookings, barberName: barbers.displayName, barberUserId: barbers.userId, customerName: users.name })
    .from(bookings)
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .innerJoin(users, eq(users.id, bookings.customerId))
    .where(eq(bookings.id, bookingId))
    .limit(1);
  return r ?? null;
}

const when = (d: Date) => `${fmtDay(d)}, ${fmtTime(d)}`;
const firstName = (n: string | null) => n?.split(' ')[0] ?? 'Un cliente';

export async function notifyBookingCreated(bookingId: string): Promise<void> {
  const r = await bookingWithPeople(bookingId);
  if (!r) return;
  await sendToUser(r.barberUserId, {
    title: 'Nueva reserva',
    body: `${firstName(r.customerName)}: ${r.booking.serviceName.toLowerCase()}, ${when(r.booking.startsAt)}.`,
    url: '/barber',
  });
}

export async function notifyCancelled(bookingId: string, by: 'customer' | 'barber'): Promise<void> {
  const r = await bookingWithPeople(bookingId);
  if (!r) return;
  if (by === 'customer') {
    await sendToUser(r.barberUserId, {
      title: 'Hora cancelada',
      body: `${firstName(r.customerName)} canceló ${when(r.booking.startsAt)}. La hora quedó libre.`,
      url: '/barber',
    });
  } else {
    await sendToUser(r.booking.customerId, {
      title: `${r.barberName} canceló tu hora`,
      body: `Tu hora del ${when(r.booking.startsAt)} se canceló. Puedes reservar otra.`,
      url: `/bookings/${r.booking.id}`,
    });
  }
}

export const REMINDER_HOURS_BEFORE = 3;
/** Cuánto después del término se pregunta "¿te atendieron?". */
export const ASK_AFTER_MIN = 15;

/** Marca el aviso como enviado antes de mandarlo: si dos ejecuciones se cruzan, solo una lo manda. */
async function claim(bookingId: string, kind: 'reminder' | 'ask_customer' | 'ask_barber'): Promise<boolean> {
  const rows = await db.insert(notificationsSent).values({ bookingId, kind }).onConflictDoNothing().returning({ id: notificationsSent.bookingId });
  return rows.length > 0;
}

/** Avisos programados. Lo llama /api/cron/notify cada ~10 minutos. */
export async function runScheduledNotifications(now = new Date()): Promise<{ reminders: number; asks: number }> {
  let reminders = 0;
  let asks = 0;

  const soon = await db
    .select({ booking: bookings, barberName: barbers.displayName })
    .from(bookings)
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .where(and(eq(bookings.status, 'booked'), gt(bookings.startsAt, now), lt(bookings.startsAt, new Date(now.getTime() + REMINDER_HOURS_BEFORE * HOUR_MS))));
  for (const r of soon) {
    if (!(await claim(r.booking.id, 'reminder'))) continue;
    await sendToUser(r.booking.customerId, {
      title: `Hoy te cortas con ${r.barberName}`,
      body: `${fmtTime(r.booking.startsAt)}, ${r.booking.serviceName.toLowerCase()}. Si no puedes ir, cancela en la app.`,
      url: `/bookings/${r.booking.id}`,
    });
    reminders++;
  }

  // Citas que ya terminaron y siguen abiertas a confirmación.
  const askFrom = new Date(now.getTime() - DEFAULT_POLICY.barberCheckHours * HOUR_MS);
  const askUntil = new Date(now.getTime() - ASK_AFTER_MIN * 60_000);
  const ended = await db
    .select({ booking: bookings, barberName: barbers.displayName, barberUserId: barbers.userId, customerName: users.name })
    .from(bookings)
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .innerJoin(users, eq(users.id, bookings.customerId))
    .where(and(eq(bookings.status, 'booked'), gt(bookings.endsAt, askFrom), lt(bookings.endsAt, askUntil),
      sql`(${bookings.customerCheck} IS NULL OR ${bookings.barberCheck} IS NULL)`));
  for (const r of ended) {
    if (r.booking.customerCheck === null && (await claim(r.booking.id, 'ask_customer'))) {
      await sendToUser(r.booking.customerId, {
        title: `¿Te atendió ${r.barberName}?`,
        body: 'Confírmalo y deja tu reseña. Toma 10 segundos.',
        url: `/bookings/${r.booking.id}`,
      });
      asks++;
    }
    if (r.booking.barberCheck === null && (await claim(r.booking.id, 'ask_barber'))) {
      await sendToUser(r.barberUserId, {
        title: `¿Vino ${firstName(r.customerName)}?`,
        body: `${fmtTime(r.booking.startsAt)}, ${r.booking.serviceName.toLowerCase()}. Márcalo para que pueda dejarte reseña.`,
        url: '/barber',
      });
      asks++;
    }
  }
  return { reminders, asks };
}

