/** Rúbrica de docs/definiciones.md: 4 criterios de 1 a 3. */
export const CRITERIA = ['technique', 'variety', 'finish', 'presentation'] as const;
export type Criterion = (typeof CRITERIA)[number];
export type Scores = Readonly<Record<Criterion, 1 | 2 | 3>>;

export const PASS_TOTAL = 9;
export const REAPPLY_AFTER_DAYS = 60;
export const VALIDITY_MONTHS = 12;
export const MIN_PORTFOLIO_ITEMS = 12;

export type CertificationResult =
  | { readonly certified: true; readonly total: number }
  | { readonly certified: false; readonly total: number; readonly reason: 'low_total' | 'weak_criterion' };

export function evaluate(scores: Scores): CertificationResult {
  const values = CRITERIA.map((c) => scores[c]);
  const total = values.reduce<number>((s, v) => s + v, 0);
  if (values.some((v) => v === 1)) return { certified: false, total, reason: 'weak_criterion' };
  if (total < PASS_TOTAL) return { certified: false, total, reason: 'low_total' };
  return { certified: true, total };
}

export function canApply(portfolioItems: number, lastRejectedAt: Date | null, now: Date): boolean {
  if (portfolioItems < MIN_PORTFOLIO_ITEMS) return false;
  if (lastRejectedAt === null) return true;
  return now.getTime() - lastRejectedAt.getTime() >= REAPPLY_AFTER_DAYS * 24 * 60 * 60 * 1000;
}

export function expiresAt(certifiedAt: Date): Date {
  const d = new Date(certifiedAt);
  d.setUTCMonth(d.getUTCMonth() + VALIDITY_MONTHS);
  return d;
}
