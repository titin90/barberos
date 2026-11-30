/** Parámetros del marketplace. Los valores son las propuestas de docs/definiciones.md. */
export interface MarketplacePolicy {
  /** Cancelar con menos anticipación cuenta como cancelación tardía. */
  readonly lateCancelHours: number;
  /** Desde el término de la cita, cuánto tiene el barbero para marcar asistencia. */
  readonly barberCheckHours: number;
  /** Desde el término de la cita, cuánto tiene el cliente para confirmar. */
  readonly customerCheckHours: number;
  readonly reviewWindowDays: number;
  readonly strikes: { readonly windowDays: number; readonly threshold: number };
}

export const DEFAULT_POLICY: MarketplacePolicy = {
  lateCancelHours: 24,
  barberCheckHours: 48,
  customerCheckHours: 7 * 24,
  reviewWindowDays: 14,
  strikes: { windowDays: 90, threshold: 3 },
};

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
