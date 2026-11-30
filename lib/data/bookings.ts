import 'server-only';
import { and, asc, desc, eq, gt, gte, inArray, lt } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { availabilityRules, barbers, bookings, reviews, services, timeOff, users } from '@/lib/db/schema';
import { DAY_MS, DEFAULT_POLICY } from '@/lib/domain/policy';
import { availableSlots } from '@/lib/domain/slots';
import { addDays, weekdayOf, zonedToUtc } from '@/lib/domain/time';
import { outcomeOf, strikesFor } from './outcomes';

export interface SlotSettings { readonly id: string; readonly slotStepMin: number; readonly bufferMin: number }

export async function slotsFor(barber: SlotSettings, durationMin: number, date: string, now = new Date()): Promise<Date[]> {
  const barberId = barber.id;
  const dayStart = zonedToUtc(date, 0);
  const dayEnd = zonedToUtc(addDays(date, 1), 0);
  const [rules, booked, off] = await Promise.all([
    db.select().from(availabilityRules).where(and(eq(availabilityRules.barberId, barberId), eq(availabilityRules.weekday, weekdayOf(date)))),
    db.select({ start: bookings.startsAt, end: bookings.endsAt }).from(bookings)
      .where(and(eq(bookings.barberId, barberId), eq(bookings.status, 'booked'), lt(bookings.startsAt, dayEnd), gt(bookings.endsAt, dayStart))),
    db.select({ start: timeOff.startsAt, end: timeOff.endsAt }).from(timeOff)
      .where(and(eq(timeOff.barberId, barberId), lt(timeOff.startsAt, dayEnd), gt(timeOff.endsAt, dayStart))),
  ]);
  return availableSlots({
    date, weekday: weekdayOf(date), rules, durationMin,
    stepMin: barber.slotStepMin, bufferMin: barber.bufferMin, booked, blocked: off, now,
  });
}

/** Días del horizonte que tienen al menos un tramo de atención. */
export async function workingWeekdays(barberId: string): Promise<Set<number>> {
  const rows = await db.select({ weekday: availabilityRules.weekday }).from(availabilityRules).where(eq(availabilityRules.barberId, barberId));
  return new Set(rows.map((r) => r.weekday));
}

export async function customerStrikes(userId: string) {
  const since = new Date(Date.now() - (DEFAULT_POLICY.strikes.windowDays + 10) * DAY_MS);
  const rows = await db.select().from(bookings).where(and(eq(bookings.customerId, userId), gt(bookings.startsAt, since)));
  return strikesFor(rows, 'customer');
}

/** Un cliente tiene una sola hora futura a la vez, con cualquier barbero. */
export async function upcomingBooking(userId: string, now = new Date()) {
  const [row] = await db
    .select({ id: bookings.id, startsAt: bookings.startsAt, barberName: barbers.displayName })
    .from(bookings)
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .where(and(eq(bookings.customerId, userId), eq(bookings.status, 'booked'), gt(bookings.startsAt, now)))
    .limit(1);
  return row ?? null;
}

export async function customerBookings(userId: string) {
  const rows = await db
    .select({ booking: bookings, barberName: barbers.displayName, barberSlug: barbers.slug, address: barbers.address, commune: barbers.commune, reviewId: reviews.id })
    .from(bookings)
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .leftJoin(reviews, eq(reviews.bookingId, bookings.id))
    .where(eq(bookings.customerId, userId))
    .orderBy(desc(bookings.startsAt))
    .limit(100);
  const now = new Date();
  return rows.map((r) => ({ ...r, outcome: outcomeOf(r.booking, now), hasReview: r.reviewId !== null }));
}

export async function bookingForCustomer(bookingId: string, userId: string) {
  const rows = await customerBookings(userId);
  return rows.find((r) => r.booking.id === bookingId) ?? null;
}

export async function barberAgenda(barberId: string, fromDate: Date, toDate: Date) {
  const rows = await db
    .select({ booking: bookings, customerName: users.name, customerPhone: users.phoneE164 })
    .from(bookings)
    .innerJoin(users, eq(users.id, bookings.customerId))
    .where(and(eq(bookings.barberId, barberId), gte(bookings.startsAt, fromDate), lt(bookings.startsAt, toDate)))
    .orderBy(asc(bookings.startsAt));
  const now = new Date();
  return rows.map((r) => ({ ...r, outcome: outcomeOf(r.booking, now) }));
}

/** Citas pasadas donde el barbero todavía no marca asistencia y aún está a tiempo. */
export async function barberPendingChecks(barberId: string, now = new Date()) {
  const since = new Date(now.getTime() - (DEFAULT_POLICY.barberCheckHours + 4) * 3_600_000);
  const rows = await barberAgenda(barberId, since, now);
  return rows.filter((r) => r.booking.status === 'booked' && r.booking.barberCheck === null && r.booking.startsAt <= now && r.outcome === 'pending');
}

export async function disputedBookings() {
  const rows = await db
    .select({ booking: bookings, barberName: barbers.displayName, barberSlug: barbers.slug, customerName: users.name, customerPhone: users.phoneE164 })
    .from(bookings)
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .innerJoin(users, eq(users.id, bookings.customerId))
    .where(and(eq(bookings.status, 'booked'), inArray(bookings.barberCheck, ['attended', 'no_show']), inArray(bookings.customerCheck, ['attended', 'not_attended'])))
    .orderBy(desc(bookings.startsAt))
    .limit(200);
  return rows.filter((r) => outcomeOf(r.booking) === 'disputed');
}

export async function serviceOf(barberId: string, serviceId: string) {
  const [s] = await db.select().from(services).where(and(eq(services.id, serviceId), eq(services.barberId, barberId), eq(services.active, true))).limit(1);
  return s ?? null;
}
