import { describe, expect, it } from 'vitest';
import { strikeStatus } from '@/lib/domain/strikes';
import { canApply, evaluate, expiresAt } from '@/lib/domain/certification';
import { DAY_MS, DEFAULT_POLICY as P } from '@/lib/domain/policy';

const NOW = new Date('2026-12-01T12:00:00Z');
const ago = (days: number) => new Date(NOW.getTime() - days * DAY_MS);

describe('strikeStatus', () => {
  it('3 faltas en 90 días penalizan', () =>
    expect(strikeStatus([ago(1), ago(30), ago(89)], NOW, P)).toEqual({ recentStrikes: 3, penalized: true }));
  it('las viejas no cuentan', () =>
    expect(strikeStatus([ago(1), ago(30), ago(90)], NOW, P)).toEqual({ recentStrikes: 2, penalized: false }));
});

describe('certification', () => {
  it('9 o más sin ningún 1 certifica', () => {
    expect(evaluate({ technique: 3, variety: 2, finish: 2, presentation: 2 })).toEqual({ certified: true, total: 9 });
    expect(evaluate({ technique: 2, variety: 2, finish: 2, presentation: 2 })).toEqual({ certified: false, total: 8, reason: 'low_total' });
  });
  it('un criterio en 1 rechaza aunque sume', () =>
    expect(evaluate({ technique: 3, variety: 3, finish: 3, presentation: 1 })).toEqual({ certified: false, total: 10, reason: 'weak_criterion' }));
  it('postula con 12 trabajos y 60 días después de un rechazo', () => {
    expect(canApply(11, null, NOW)).toBe(false);
    expect(canApply(12, null, NOW)).toBe(true);
    expect(canApply(12, ago(59), NOW)).toBe(false);
    expect(canApply(12, ago(60), NOW)).toBe(true);
  });
  it('vence a los 12 meses', () => expect(expiresAt(NOW).toISOString()).toBe('2027-12-01T12:00:00.000Z'));
});
