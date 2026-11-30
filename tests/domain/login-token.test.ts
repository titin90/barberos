import { describe, expect, it } from 'vitest';
import { extractToken, loginMessage, makeToken, phoneFromWhatsApp, TOKEN_ALPHABET } from '@/lib/domain/login-token';

describe('login por WhatsApp', () => {
  it('genera códigos de 6 con el alfabeto sin ambigüedades', () => {
    let i = 0;
    const t = makeToken((max) => i++ % max);
    expect(t).toHaveLength(6);
    expect(/[2-9]/.test(t)).toBe(true);
    expect(/[IO01]/.test(TOKEN_ALPHABET)).toBe(false);
  });
  it('lee el código del mensaje que armamos', () => expect(extractToken(loginMessage('K7Q2MX'))).toBe('K7Q2MX'));
  it('tolera minúsculas y texto extra', () => {
    expect(extractToken('hola! entrar a filo: k7q2mx gracias')).toBe('K7Q2MX');
    expect(extractToken('K7Q2MX')).toBe('K7Q2MX');
  });
  it('no confunde palabras ni códigos más largos', () => {
    expect(extractToken('Entrar a Filo')).toBeNull();
    expect(extractToken('ENTRAR CABRES')).toBeNull();
    expect(extractToken('K7Q2MXZ')).toBeNull();
    expect(extractToken('código K7Q2M')).toBeNull();
  });
  it('solo celulares chilenos', () => {
    expect(phoneFromWhatsApp('56912345678')).toBe('+56912345678');
    expect(phoneFromWhatsApp('5491123456789')).toBeNull();
    expect(phoneFromWhatsApp('56221234567')).toBeNull();
  });
});
