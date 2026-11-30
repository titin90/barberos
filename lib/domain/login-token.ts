/** Sin I, O, 0 ni 1: se confunden al leerlos. */
export const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const TOKEN_LENGTH = 6;

const DIGITS = '23456789';

/** Siempre lleva un dígito: así ninguna palabra de 6 letras ("ENTRAR") se confunde con un código. */
export function makeToken(random: (max: number) => number): string {
  const chars: string[] = [];
  for (let i = 0; i < TOKEN_LENGTH; i++) chars.push(TOKEN_ALPHABET[random(TOKEN_ALPHABET.length)]!);
  if (!chars.some((c) => DIGITS.includes(c))) chars[random(TOKEN_LENGTH)] = DIGITS[random(DIGITS.length)]!;
  return chars.join('');
}

export const loginMessage = (token: string) => `Entrar a Filo: ${token}`;

/** Saca el código del mensaje aunque la persona lo edite, agregue texto o lo escriba en minúsculas. */
export function extractToken(text: string): string | null {
  const re = new RegExp(`(?<![A-Z0-9])([${TOKEN_ALPHABET}]{${TOKEN_LENGTH}})(?![A-Z0-9])`, 'g');
  for (const m of text.toUpperCase().matchAll(re)) {
    if (/[2-9]/.test(m[1]!)) return m[1]!;
  }
  return null;
}

/** El "from" de WhatsApp viene sin +: "56912345678". */
export function phoneFromWhatsApp(from: string): string | null {
  return /^569\d{8}$/.test(from) ? `+${from}` : null;
}
