import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { markVerified } from '@/lib/auth/whatsapp-login';
import { extractToken, phoneFromWhatsApp } from '@/lib/domain/login-token';

/** Meta llama con GET una vez al configurar el webhook. */
export function GET(req: Request) {
  const url = new URL(req.url);
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && url.searchParams.get('hub.mode') === 'subscribe' && url.searchParams.get('hub.verify_token') === token) {
    return new Response(url.searchParams.get('hub.challenge') ?? '', { status: 200 });
  }
  return new Response('No autorizado', { status: 403 });
}

function validSignature(raw: string, header: string | null): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !header?.startsWith('sha256=')) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(raw).digest('hex'), 'hex');
  const given = Buffer.from(header.slice(7), 'hex');
  return expected.length === given.length && timingSafeEqual(expected, given);
}

const payloadSchema = z.object({
  entry: z.array(z.object({
    changes: z.array(z.object({
      value: z.object({
        messages: z.array(z.object({
          from: z.string(),
          type: z.string(),
          text: z.object({ body: z.string() }).optional(),
        })).optional(),
      }),
    })),
  })),
});

/**
 * Mensajes entrantes. Recibir no tiene costo y no respondemos, así que el login es gratis.
 * Siempre se responde 200: si no, Meta reintenta el mismo aviso durante horas.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get('x-hub-signature-256'))) return new Response('Firma inválida', { status: 401 });

  let json: unknown;
  try { json = JSON.parse(raw); } catch { return new Response('ok'); }
  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) return new Response('ok');

  for (const entry of parsed.data.entry) {
    for (const change of entry.changes) {
      for (const msg of change.value.messages ?? []) {
        if (msg.type !== 'text' || !msg.text) continue;
        const phone = phoneFromWhatsApp(msg.from);
        const token = extractToken(msg.text.body);
        if (phone && token) await markVerified(token, phone);
      }
    }
  }
  return new Response('ok');
}
