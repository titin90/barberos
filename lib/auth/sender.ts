import 'server-only';

/**
 * Envío del código de acceso. Falta elegir proveedor (WhatsApp Cloud API o SMS):
 * mientras tanto, fuera de producción el código se muestra en pantalla y en consola.
 */
export async function sendCode(phone: string, code: string): Promise<{ ok: true; devCode: string | null } | { ok: false }> {
  if (process.env.NODE_ENV !== 'production' || process.env.OTP_SHOW_ON_SCREEN === '1') {
    console.info(`[otp] ${phone.slice(0, -4)}**** → ${code}`);
    return { ok: true, devCode: code };
  }
  console.error('[otp] sin proveedor configurado');
  return { ok: false };
}
