/** Pesos chilenos: siempre enteros, nunca decimales. */
export function assertClp(amount: number, label = 'amount'): void {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`${label} debe ser un entero de CLP no negativo`);
  }
}

/** Aplica puntos base con redondeo al peso más cercano. */
export function applyBps(amountClp: number, bps: number): number {
  assertClp(amountClp);
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) {
    throw new RangeError('bps debe estar entre 0 y 10000');
  }
  return Math.round((amountClp * bps) / 10_000);
}
