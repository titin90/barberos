import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db/client';
import { portfolioItems } from '@/lib/db/schema';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return new Response('No encontrada', { status: 404 });
  const [row] = await db.select({ mime: portfolioItems.mime, bytes: portfolioItems.bytes }).from(portfolioItems).where(eq(portfolioItems.id, id.data)).limit(1);
  if (!row) return new Response('No encontrada', { status: 404 });
  // El id de la foto nunca cambia de contenido: se puede guardar para siempre.
  return new Response(new Uint8Array(row.bytes), {
    headers: { 'Content-Type': row.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}
