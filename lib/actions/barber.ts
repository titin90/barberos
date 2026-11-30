'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { requireBarber, requireUser } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { availabilityRules, barbers, certificationApplications, portfolioItems, services, timeOff } from '@/lib/db/schema';
import { canApply } from '@/lib/domain/certification';
import { MAX_BUFFER_MIN, rulesOverlap, SLOT_STEPS, type Rule } from '@/lib/domain/slots';
import { isValidSlug, slugify } from '@/lib/domain/slug';
import { hhmmToMinutes, parseDate, zonedToUtc } from '@/lib/domain/time';
import { MIN_PHOTOS_TO_PUBLISH, publishChecklist } from '@/lib/data/barbers';
import { MAX_PHOTOS, sniffImage } from '@/lib/images';
import { firstError, formObject, pgCode, type FormState } from './form';

const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'El nombre debe tener al menos 2 letras.').max(60),
  slug: z.string().trim().toLowerCase().refine(isValidSlug, 'La dirección usa letras, números y guiones (3 a 40).'),
  commune: z.string().trim().min(2, 'Escribe tu comuna.').max(60),
  address: z.string().trim().max(120).default(''),
  instagram: z.string().trim().transform((v) => v.replace(/^@/, '')).pipe(z.string().regex(/^[A-Za-z0-9._]{0,30}$/, 'Revisa el usuario de Instagram.')).default(''),
  bio: z.string().trim().max(500, 'Máximo 500 caracteres.').default(''),
});

export async function createBarberAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser('/barber/start');
  if (user.barber) redirect('/barber');
  const raw = formObject(fd);
  const parsed = profileSchema.safeParse({ ...raw, slug: raw.slug || slugify(raw.displayName ?? '') });
  if (!parsed.success) return { error: firstError(parsed.error) };
  try {
    await db.insert(barbers).values({ userId: user.id, ...parsed.data });
  } catch (e) {
    if (pgCode(e) === '23505') return { error: 'Esa dirección ya la usa otro barbero. Prueba con otra.' };
    throw e;
  }
  redirect('/barber/services');
}

export async function updateProfileAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { barber } = await requireBarber('/barber/profile');
  const parsed = profileSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  try {
    await db.update(barbers).set(parsed.data).where(eq(barbers.id, barber.id));
  } catch (e) {
    if (pgCode(e) === '23505') return { error: 'Esa dirección ya la usa otro barbero.' };
    throw e;
  }
  revalidatePath('/barber', 'layout');
  return { ok: 'Perfil guardado.' };
}

export async function setPublishedAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { barber } = await requireBarber('/barber');
  const publish = fd.get('publish') === '1';
  if (publish) {
    const c = await publishChecklist(barber.id);
    if (c.services === 0 || c.rules === 0 || c.photos < MIN_PHOTOS_TO_PUBLISH) {
      return { error: `Para publicar necesitas al menos un servicio, tu horario y ${MIN_PHOTOS_TO_PUBLISH} fotos de tus cortes.` };
    }
  }
  await db.update(barbers).set({ published: publish }).where(eq(barbers.id, barber.id));
  revalidatePath('/', 'layout');
  return { ok: publish ? 'Tu perfil ya aparece en el directorio.' : 'Tu perfil quedó oculto.' };
}

const serviceSchema = z.object({
  name: z.string().trim().min(2, 'Ponle nombre al servicio.').max(60),
  durationMin: z.coerce.number().int().min(15, 'Mínimo 15 minutos.').max(240, 'Máximo 4 horas.').multipleOf(5, 'Usa múltiplos de 5 minutos.'),
  priceClp: z.preprocess((v) => String(v ?? '').replace(/\D/g, ''), z.coerce.number({ error: 'Pon el precio del servicio.' }).int().min(1, 'Pon el precio del servicio.').max(1_000_000, 'Revisa el precio.')),
});

export async function addServiceAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { barber } = await requireBarber('/barber/services');
  const parsed = serviceSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  await db.insert(services).values({ barberId: barber.id, ...parsed.data });
  revalidatePath('/barber/services');
  return { ok: 'Servicio agregado.' };
}

export async function removeServiceAction(fd: FormData): Promise<void> {
  const { barber } = await requireBarber('/barber/services');
  const id = z.uuid().safeParse(fd.get('serviceId'));
  if (!id.success) return;
  // Se desactiva en vez de borrar: las reservas pasadas siguen apuntando a él.
  await db.update(services).set({ active: false }).where(and(eq(services.id, id.data), eq(services.barberId, barber.id)));
  revalidatePath('/barber/services');
}

export async function saveHoursAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { barber } = await requireBarber('/barber/hours');
  const rules: Rule[] = [];
  for (let weekday = 0; weekday < 7; weekday++) {
    for (let slot = 0; slot < 2; slot++) {
      const start = String(fd.get(`d${weekday}s${slot}start`) ?? '');
      const end = String(fd.get(`d${weekday}s${slot}end`) ?? '');
      if (!start && !end) continue;
      const s = hhmmToMinutes(start), e = hhmmToMinutes(end);
      if (s === null || e === null) return { error: 'Completa las horas de inicio y término de cada tramo.' };
      if (s >= e) return { error: 'Cada tramo tiene que terminar después de empezar.' };
      rules.push({ weekday, startMin: s, endMin: e });
    }
  }
  if (rulesOverlap(rules)) return { error: 'Hay tramos que se pisan el mismo día.' };
  await db.transaction(async (tx) => {
    await tx.delete(availabilityRules).where(eq(availabilityRules.barberId, barber.id));
    if (rules.length > 0) await tx.insert(availabilityRules).values(rules.map((r) => ({ barberId: barber.id, ...r })));
  });
  revalidatePath('/barber/hours');
  return { ok: 'Horario guardado. Las horas ya reservadas no cambian.' };
}

const timeOffSchema = z.object({
  date: z.string().refine((d) => parseDate(d) !== null, 'Elige un día.'),
  start: z.string().default(''),
  end: z.string().default(''),
  note: z.string().trim().max(80).default(''),
});

export async function addTimeOffAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { barber } = await requireBarber('/barber/hours');
  const parsed = timeOffSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const s = parsed.data.start ? hhmmToMinutes(parsed.data.start) : 0;
  const e = parsed.data.end ? hhmmToMinutes(parsed.data.end) : 1440;
  if (s === null || e === null || s >= e) return { error: 'Revisa las horas del bloqueo.' };
  await db.insert(timeOff).values({ barberId: barber.id, startsAt: zonedToUtc(parsed.data.date, s), endsAt: zonedToUtc(parsed.data.date, e), note: parsed.data.note });
  revalidatePath('/barber/hours');
  return { ok: 'Bloqueo agregado. Las reservas que ya existían en ese rato siguen vigentes.' };
}

export async function removeTimeOffAction(fd: FormData): Promise<void> {
  const { barber } = await requireBarber('/barber/hours');
  const id = z.uuid().safeParse(fd.get('timeOffId'));
  if (!id.success) return;
  await db.delete(timeOff).where(and(eq(timeOff.id, id.data), eq(timeOff.barberId, barber.id)));
  revalidatePath('/barber/hours');
}

export async function uploadPhotoAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { barber } = await requireBarber('/barber/portfolio');
  const file = fd.get('photo');
  if (!(file instanceof File) || file.size === 0) return { error: 'Elige una foto.' };
  if (file.size > 1_500_000) return { error: 'La foto pesa demasiado (máximo 1,5 MB).' };
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) return { error: 'Sube una foto JPG, PNG o WebP.' };
  const caption = String(fd.get('caption') ?? '').trim().slice(0, 80);
  const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(portfolioItems).where(eq(portfolioItems.barberId, barber.id));
  if ((count?.n ?? 0) >= MAX_PHOTOS) return { error: `Puedes tener hasta ${MAX_PHOTOS} fotos. Borra alguna para subir otra.` };
  await db.insert(portfolioItems).values({ barberId: barber.id, mime, bytes, caption });
  revalidatePath('/barber/portfolio');
  return { ok: 'Foto subida.' };
}

export async function removePhotoAction(fd: FormData): Promise<void> {
  const { barber } = await requireBarber('/barber/portfolio');
  const id = z.uuid().safeParse(fd.get('photoId'));
  if (!id.success) return;
  await db.delete(portfolioItems).where(and(eq(portfolioItems.id, id.data), eq(portfolioItems.barberId, barber.id)));
  revalidatePath('/barber/portfolio');
}

export async function applyCertificationAction(_prev: FormState): Promise<FormState> {
  const { barber } = await requireBarber('/barber/certification');
  const [photos] = await db.select({ n: sql<number>`count(*)::int` }).from(portfolioItems).where(eq(portfolioItems.barberId, barber.id));
  const [lastRejected] = await db
    .select({ at: certificationApplications.reviewedAt })
    .from(certificationApplications)
    .where(and(eq(certificationApplications.barberId, barber.id), eq(certificationApplications.status, 'rejected')))
    .orderBy(sql`${certificationApplications.reviewedAt} DESC`)
    .limit(1);
  if (!canApply(photos?.n ?? 0, lastRejected?.at ?? null, new Date())) {
    return { error: 'Necesitas al menos 12 fotos, y si te rechazaron, esperar 60 días desde la revisión.' };
  }
  try {
    await db.insert(certificationApplications).values({ barberId: barber.id });
  } catch (e) {
    if (pgCode(e) === '23505') return { error: 'Ya tienes una postulación en revisión.' };
    throw e;
  }
  revalidatePath('/barber/certification');
  return { ok: 'Postulación enviada.' };
}

const slotSettingsSchema = z.object({
  slotStepMin: z.coerce.number().int().refine((v) => (SLOT_STEPS as readonly number[]).includes(v), 'Elige cada cuánto parten tus horas.'),
  bufferMin: z.coerce.number().int().min(0).max(MAX_BUFFER_MIN).multipleOf(5),
});

export async function saveSlotSettingsAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { barber } = await requireBarber('/barber/hours');
  const parsed = slotSettingsSchema.safeParse(formObject(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  await db.update(barbers).set(parsed.data).where(eq(barbers.id, barber.id));
  revalidatePath('/barber/hours');
  return { ok: 'Bloques guardados. Las horas ya reservadas no cambian.' };
}
