import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/domain/redirect';

describe('safeNext', () => {
  it.each(['/bookings', '/b/nico-fades/book?service=x&date=2026-12-01', '/a#b'])('acepta %s', (v) => expect(safeNext(v)).toBe(v));
  it.each(['//evil.com', '/\\evil.com', '/\\/evil.com', 'https://evil.com', '/\tevil', '/.//evil.com', '/a/..//evil.com', '/%2e//evil.com', 'evil', '', null, 42])('rechaza %s', (v) =>
    expect(safeNext(v, '/x')).toBe('/x'));
});
