'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { certificationApplications } from '@/lib/db/schema';
import { CRITERIA, evaluate, type Scores } from '@/lib/domain/certification';
import { formObject, type FormState } from './form';

const score = z.coerce.number().int().min(1).max(3);
const schema = z.object({
  applicationId: z.uuid(),
  technique: score, variety: score, finish: score, presentation: score,
  notes: z.string().trim().max(1000).default(''),
});

export async function reviewCertificationAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(formObject(fd));
  if (!parsed.success) return { error: 'Pon nota de 1 a 3 en los cuatro criterios.' };
  const scores = Object.fromEntries(CRITERIA.map((c) => [c, parsed.data[c]])) as Scores;
  const result = evaluate(scores);
  const updated = await db
    .update(certificationApplications)
    .set({ status: result.certified ? 'certified' : 'rejected', scores, notes: parsed.data.notes, reviewedBy: admin.id, reviewedAt: new Date() })
    .where(and(eq(certificationApplications.id, parsed.data.applicationId), eq(certificationApplications.status, 'pending')))
    .returning({ id: certificationApplications.id });
  if (updated.length === 0) return { error: 'Esta postulación ya fue revisada.' };
  revalidatePath('/admin');
  redirect('/admin');
}
