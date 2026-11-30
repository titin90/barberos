import { describe, expect, it } from 'vitest';
import { isAllowedPushEndpoint } from '@/lib/domain/push-endpoint';

describe('isAllowedPushEndpoint', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/QGx',
    'https://wns2-par02p.notify.windows.com/w/?token=x',
  ])('acepta %s', (u) => expect(isAllowedPushEndpoint(u)).toBe(true));
  it.each([
    'http://fcm.googleapis.com/x',
    'https://fcm.googleapis.com:8443/x',
    'https://fcm.googleapis.com.evil.com/x',
    'https://evil.com/fcm.googleapis.com',
    'https://user@fcm.googleapis.com/x',
    'https://169.254.169.254/latest',
    'https://localhost/x',
    'no-es-url',
  ])('rechaza %s', (u) => expect(isAllowedPushEndpoint(u)).toBe(false));
});
