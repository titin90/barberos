import 'server-only';
import { and, asc, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { availabilityRules, barbers, bookings, certificationApplications, portfolioItems, reviews, services, users } from '@/lib/db/schema';
import { VALIDITY_MONTHS } from '@/lib/domain/certification';
import { DAY_MS, DEFAULT_POLICY } from '@/lib/domain/policy';
import { barberRating, type BarberRating } from '@/lib/domain/reviews';
import { strikesFor } from './outcomes';

export interface BarberCard {
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly commune: string;
  readonly certified: boolean;
  readonly rating: BarberRating;
  readonly photoIds: readonly string[];
  readonly fromPriceClp: number | null;
}

/** Sello vigente: certificado en los últimos 12 meses y sin faltas acumuladas. */
async function certifiedSet(barberIds: readonly string[]): Promise<Set<string>> {
  if (barberIds.length === 0) return new Set();
  const since = new Date();
  since.setMonth(since.getMonth() - VALIDITY_MONTHS);
  const rows = await db
    .selectDistinct({ barberId: certificationApplications.barberId })
    .from(certificationApplications)
    .where(and(inArray(certificationApplications.barberId, [...barberIds]), eq(certificationApplications.status, 'certified'), gt(certificationApplications.reviewedAt, since)));
  const penalized = await penalizedSet(barberIds);
  return new Set(rows.map((r) => r.barberId).filter((id) => !penalized.has(id)));
}

export async function penalizedSet(barberIds: readonly string[]): Promise<Set<string>> {
  if (barberIds.length === 0) return new Set();
  const since = new Date(Date.now() - (DEFAULT_POLICY.strikes.windowDays + 10) * DAY_MS);
  const rows = await db.select().from(bookings).where(and(inArray(bookings.barberId, [...barberIds]), gt(bookings.startsAt, since)));
  const byBarber = new Map<string, (typeof rows)[number][]>();
  for (const r of rows) byBarber.set(r.barberId, [...(byBarber.get(r.barberId) ?? []), r]);
  const out = new Set<string>();
  for (const [id, list] of byBarber) if (strikesFor(list, 'barber').penalized) out.add(id);
  return out;
}

async function ratings(barberIds: readonly string[]): Promise<Map<string, BarberRating>> {
  const out = new Map<string, BarberRating>();
  if (barberIds.length === 0) return out;
  const rows = await db
    .select({ barberId: reviews.barberId, customerId: reviews.customerId, stars: reviews.stars, createdAt: reviews.createdAt })
    .from(reviews)
    .where(inArray(reviews.barberId, [...barberIds]));
  const grouped = new Map<string, typeof rows>();
  for (const r of rows) grouped.set(r.barberId, [...(grouped.get(r.barberId) ?? []), r]);
  for (const id of barberIds) out.set(id, barberRating(grouped.get(id) ?? []));
  return out;
}

export async function listBarbers(filter: { commune?: string | undefined }): Promise<BarberCard[]> {
  const base = await db
    .select({ id: barbers.id, slug: barbers.slug, displayName: barbers.displayName, commune: barbers.commune })
    .from(barbers)
    .where(and(eq(barbers.published, true), filter.commune ? eq(barbers.commune, filter.commune) : undefined));
  const ids = base.map((b) => b.id);
  if (ids.length === 0) return [];

  const [cert, rate, penalized, photos, prices] = await Promise.all([
    certifiedSet(ids),
    ratings(ids),
    penalizedSet(ids),
    db
      .select({ barberId: portfolioItems.barberId, id: portfolioItems.id })
      .from(portfolioItems)
      .where(inArray(portfolioItems.barberId, ids))
      .orderBy(desc(portfolioItems.createdAt)),
    db
      .select({ barberId: services.barberId, min: sql<number | null>`min(${services.priceClp})` })
      .from(services)
      .where(and(inArray(services.barberId, ids), eq(services.active, true)))
      .groupBy(services.barberId),
  ]);
  const photoMap = new Map<string, string[]>();
  for (const p of photos) {
    const list = photoMap.get(p.barberId) ?? [];
    if (list.length < 3) photoMap.set(p.barberId, [...list, p.id]);
  }
  const priceMap = new Map(prices.map((p) => [p.barberId, p.min]));

  const cards = base.map((b) => ({
    ...b,
    certified: cert.has(b.id),
    rating: rate.get(b.id) ?? { average: null, distinctCustomers: 0, totalReviews: 0 },
    photoIds: photoMap.get(b.id) ?? [],
    fromPriceClp: priceMap.get(b.id) ?? null,
    penalized: penalized.has(b.id),
  }));
  // Orden: sin faltas primero, después certificados, después nota y cantidad de clientes.
  cards.sort((a, b) =>
    Number(a.penalized) - Number(b.penalized) ||
    Number(b.certified) - Number(a.certified) ||
    (b.rating.average ?? 0) - (a.rating.average ?? 0) ||
    b.rating.distinctCustomers - a.rating.distinctCustomers ||
    a.displayName.localeCompare(b.displayName, 'es'));
  return cards.map(({ penalized: _p, ...c }) => c);
}

export async function listCommunes(): Promise<string[]> {
  const rows = await db.selectDistinct({ commune: barbers.commune }).from(barbers).where(eq(barbers.published, true)).orderBy(asc(barbers.commune));
  return rows.map((r) => r.commune);
}

export async function barberBySlug(slug: string) {
  const [b] = await db.select().from(barbers).where(eq(barbers.slug, slug)).limit(1);
  return b ?? null;
}

export async function barberById(id: string) {
  const [b] = await db.select().from(barbers).where(eq(barbers.id, id)).limit(1);
  return b ?? null;
}

export async function barberProfile(slug: string) {
  const barber = await barberBySlug(slug);
  if (!barber) return null;
  const [svc, photos, rev, cert, rate, rules] = await Promise.all([
    db.select().from(services).where(and(eq(services.barberId, barber.id), eq(services.active, true))).orderBy(asc(services.durationMin)),
    db.select({ id: portfolioItems.id, caption: portfolioItems.caption }).from(portfolioItems).where(eq(portfolioItems.barberId, barber.id)).orderBy(desc(portfolioItems.createdAt)),
    db
      .select({ id: reviews.id, stars: reviews.stars, body: reviews.body, createdAt: reviews.createdAt, customerName: users.name, serviceName: bookings.serviceName })
      .from(reviews)
      .innerJoin(users, eq(users.id, reviews.customerId))
      .innerJoin(bookings, eq(bookings.id, reviews.bookingId))
      .where(eq(reviews.barberId, barber.id))
      .orderBy(desc(reviews.createdAt))
      .limit(50),
    certifiedSet([barber.id]),
    ratings([barber.id]),
    db.select().from(availabilityRules).where(eq(availabilityRules.barberId, barber.id)),
  ]);
  return {
    barber,
    services: svc,
    photos,
    reviews: rev,
    certified: cert.has(barber.id),
    rating: rate.get(barber.id) ?? { average: null, distinctCustomers: 0, totalReviews: 0 },
    hasHours: rules.length > 0,
  };
}

/** Qué le falta al barbero para aparecer en el directorio. */
export async function publishChecklist(barberId: string) {
  const [[svc], [rules], [photos]] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(services).where(and(eq(services.barberId, barberId), eq(services.active, true))),
    db.select({ n: sql<number>`count(*)::int` }).from(availabilityRules).where(eq(availabilityRules.barberId, barberId)),
    db.select({ n: sql<number>`count(*)::int` }).from(portfolioItems).where(eq(portfolioItems.barberId, barberId)),
  ]);
  return { services: svc?.n ?? 0, rules: rules?.n ?? 0, photos: photos?.n ?? 0 };
}

export const MIN_PHOTOS_TO_PUBLISH = 3;
