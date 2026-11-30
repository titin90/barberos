import 'server-only';

/**
 * Hora de la petición. Las páginas que la usan son componentes de servidor
 * dinámicos: se renderizan una vez por petición, así que no hay re-render que
 * pueda dar resultados distintos (lo que vigila react-hooks/purity).
 */
export function requestNow(): number {
  return Date.now();
}
