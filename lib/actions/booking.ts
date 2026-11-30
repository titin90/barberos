'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { requireBarber, requireUser, safeNext } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { barbers, bookings, reviews, users } from '@/lib/db/schema';
import { apply, type ActionError, type BookingAction } from '@/lib/domain/booking';
import { DEFAULT_POLICY } from '@/lib/domain/policy';
import { reviewEligibility } from '@/lib/domain/reviews';
import { localDate, MINUTE_MS } from '@/lib/domain/time';
import { customerStrikes, serviceOf, slotsFor, upcomingBooking } from '@/lib/data/bookings';
import { notifyBookingCreated, notifyCancelled } from '@/lib/notify/events';
import { outcomeOf, toDomain } from '@/lib/data/outcomes';
import { firstError, formObject, pgCode, type FormState } from './form';

const ACTION_ERRORS: Record<ActionError, string> = {
  not_booked: 'Esta reserva ya no está activa.',
  too_early: 'Todavía no es la hora de la cita.',
  too_late: 'Ya pasó el plazo para hacer esto.',
  already_checked: 'Ya marcaste esta cita.',
};

const createSchema = z.object({
  barberId: z.uuid(),
  serviceId: z.uuid(),
  startsAt: z.iso.datetime(),
});

export async function createBookingAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = createSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: 'Elige un servicio y una hora.' };
  const { barberId, serviceId } = parsed.data;
  const [barber] = await db.select().from(barbers).where(eq(barbers.id, barberId)).limit(1);
  if (!barber || !barber.published) return { error: 'Este barbero no está recibiendo reservas.' };

  const user = await requireUser(safeNext(fd.get('returnTo'), `/b/${barber.slug}`));
  if (barber.userId === user.id) return { error: 'No puedes reservarte a ti mismo.' };

  const strikes = await customerStrikes(user.id);
  if (strikes.penalized) {
    return { error: 'Tienes 3 faltas en los últimos 90 días (no llegar o cancelar tarde). Podrás reservar cuando bajen.' };
  }
  const current = await upcomingBooking(user.id);
  if (current) return { error: `Ya tienes una hora reservada con ${current.barberName}. Puedes tener una a la vez: cancélala o espera a que pase.` };

  const service = await serviceOf(barberId, serviceId);
  if (!service) return { error: 'Ese servicio ya no está disponible.' };

  // La hora tiene que salir de la agenda real: no se acepta cualquier instante que llegue del formulario.
  const startsAt = new Date(parsed.data.startsAt);
  const slots = await slotsFor(barber, service.durationMin, localDate(startsAt));
  if (!slots.some((s) => s.getTime() === startsAt.getTime())) return { error: 'Esa hora ya no está disponible. Elige otra.' };

  let id: string;
  try {
    const created = await db.transaction(async (tx) => {
      // Bloquea la fila del cliente: dos pestañas reservando a la vez no pueden saltarse el tope de una hora.
      await tx.execute(sql`SELECT 1 FROM users WHERE id = ${user.id} FOR UPDATE`);
      const [other] = await tx.select({ id: bookings.id }).from(bookings)
        .where(and(eq(bookings.customerId, user.id), eq(bookings.status, 'booked'), gt(bookings.startsAt, new Date())))
        .limit(1);
      if (other) return null;
      const [row] = await tx.insert(bookings).values({
        barberId, customerId: user.id, serviceId, serviceName: service.name,
        startsAt, endsAt: new Date(startsAt.getTime() + service.durationMin * MINUTE_MS),
      }).returning({ id: bookings.id });
      return row!.id;
    });
    if (!created) return { error: 'Ya tienes una hora reservada. Puedes tener una a la vez.' };
    id = created;
  } catch (e) {
    if (pgCode(e) === '23P01') return { error: 'Alguien tomó esa hora recién. Elige otra.' };
    throw e;
  }
  await notifyBookingCreated(id);
  revalidatePath('/bookings');
  redirect(`/bookings/${id}?new=1`);
}

async function loadOwned(bookingId: string, by: { customerId?: string; barberId?: string }) {
  const [row] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!row) return null;
  if (by.customerId && row.customerId !== by.customerId) return null;
  if (by.barberId && row.barberId !== by.barberId) return null;
  return row;
}

function check(row: typeof bookings.$inferSelect, action: BookingAction): string | null {
  const r = apply(toDomain(row), action, new Date(), DEFAULT_POLICY);
  return r.ok ? null : ACTION_ERRORS[r.error];
}

const idSchema = z.object({ bookingId: z.uuid() });

export async function customerCancelAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = idSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: 'Reserva inválida.' };
  const user = await requireUser('/bookings');
  const row = await loadOwned(parsed.data.bookingId, { customerId: user.id });
  if (!row) return { error: 'No encontramos esa reserva.' };
  const next = apply(toDomain(row), { type: 'customer_cancel' }, new Date(), DEFAULT_POLICY);
  if (!next.ok) return { error: ACTION_ERRORS[next.error] };
  await db.update(bookings)
    .set({ status: 'cancelled_by_customer', cancelledLate: next.booking.cancelledLate, cancelledAt: new Date() })
    .where(and(eq(bookings.id, row.id), eq(bookings.status, 'booked')));
  await notifyCancelled(row.id, 'customer');
  revalidatePath(`/bookings/${row.id}`);
  return { ok: next.booking.cancelledLate ? 'Reserva cancelada. Como faltaban menos de 24 horas, cuenta como cancelación tardía.' : 'Reserva cancelada.' };
}

const customerCheckSchema = z.object({
  bookingId: z.uuid(),
  value: z.enum(['attended', 'not_attended']),
});

export async function customerCheckAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = customerCheckSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: 'Responde si te atendieron.' };
  const user = await requireUser('/bookings');
  const row = await loadOwned(parsed.data.bookingId, { customerId: user.id });
  if (!row) return { error: 'No encontramos esa reserva.' };
  const err = check(row, { type: 'customer_check', value: parsed.data.value });
  if (err) return { error: err };
  await db.update(bookings)
    .set({ customerCheck: parsed.data.value, customerCheckedAt: new Date() })
    .where(and(eq(bookings.id, row.id), eq(bookings.status, 'booked'), isNull(bookings.customerCheck)));
  revalidatePath(`/bookings/${row.id}`);
  return { ok: parsed.data.value === 'attended' ? 'Listo, confirmaste la atención.' : 'Gracias por avisar. Lo vamos a revisar.' };
}

const reviewSchema = z.object({
  bookingId: z.uuid(),
  stars: z.coerce.number().int().min(1, 'Elige de 1 a 5 estrellas.').max(5, 'Elige de 1 a 5 estrellas.'),
  body: z.string().trim().max(600, 'Máximo 600 caracteres.').default(''),
});

export async function reviewAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = reviewSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const user = await requireUser('/bookings');
  const row = await loadOwned(parsed.data.bookingId, { customerId: user.id });
  if (!row) return { error: 'No encontramos esa reserva.' };

  const [barber] = await db.select({ userId: barbers.userId }).from(barbers).where(eq(barbers.id, row.barberId));
  const [barberUser] = barber ? await db.select({ phone: users.phoneE164 }).from(users).where(eq(users.id, barber.userId)) : [];
  const [existing] = await db.select({ id: reviews.id }).from(reviews).where(eq(reviews.bookingId, row.id));

  const eligibility = reviewEligibility(
    { outcome: outcomeOf(row), endsAt: row.endsAt, hasReview: existing !== undefined, customerIsBarber: barberUser?.phone === user.phoneE164 },
    new Date(),
    DEFAULT_POLICY,
  );
  if (!eligibility.ok) {
    const msg = {
      not_completed: 'La reseña se habilita cuando tú y el barbero confirman la atención.',
      window_closed: 'Pasaron más de 14 días desde la cita.',
      already_reviewed: 'Ya dejaste tu reseña para esta cita.',
      self_review: 'No puedes reseñarte a ti mismo.',
    }[eligibility.reason];
    return { error: msg };
  }
  try {
    await db.insert(reviews).values({ bookingId: row.id, barberId: row.barberId, customerId: user.id, stars: parsed.data.stars, body: parsed.data.body });
  } catch (e) {
    if (pgCode(e) === '23505') return { error: 'Ya dejaste tu reseña para esta cita.' };
    throw e;
  }
  revalidatePath(`/bookings/${row.id}`);
  return { ok: 'Reseña publicada.' };
}

const barberCheckSchema = z.object({ bookingId: z.uuid(), value: z.enum(['attended', 'no_show']) });

export async function barberCheckAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = barberCheckSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: 'Marca si vino o no.' };
  const { barber } = await requireBarber('/barber');
  const row = await loadOwned(parsed.data.bookingId, { barberId: barber.id });
  if (!row) return { error: 'No encontramos esa reserva.' };
  const err = check(row, { type: 'barber_check', value: parsed.data.value });
  if (err) return { error: err };
  await db.update(bookings)
    .set({ barberCheck: parsed.data.value, barberCheckedAt: new Date() })
    .where(and(eq(bookings.id, row.id), eq(bookings.status, 'booked'), isNull(bookings.barberCheck)));
  revalidatePath('/barber');
  return { ok: parsed.data.value === 'attended' ? 'Marcado: vino.' : 'Marcado: no vino.' };
}

export async function barberCancelAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = idSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: 'Reserva inválida.' };
  const { barber } = await requireBarber('/barber');
  const row = await loadOwned(parsed.data.bookingId, { barberId: barber.id });
  if (!row) return { error: 'No encontramos esa reserva.' };
  const err = check(row, { type: 'barber_cancel' });
  if (err) return { error: err };
  await db.update(bookings)
    .set({ status: 'cancelled_by_barber', cancelledAt: new Date() })
    .where(and(eq(bookings.id, row.id), eq(bookings.status, 'booked')));
  await notifyCancelled(row.id, 'barber');
  revalidatePath('/barber');
  return { ok: 'Reserva cancelada. Le avisamos al cliente. Cuenta como falta tuya.' };
}
