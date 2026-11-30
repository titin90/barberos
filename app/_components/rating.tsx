import type { BarberRating } from '@/lib/domain/reviews';

export function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return <span className="stars" aria-hidden>{'★'.repeat(full)}{'☆'.repeat(5 - full)}</span>;
}

/** Se muestra la cantidad de clientes, no de reseñas: es lo que cuenta en la nota. */
export function RatingLine({ rating }: { rating: BarberRating }) {
  if (rating.average === null) return <span className="muted small">Sin reseñas todavía</span>;
  const people = rating.distinctCustomers === 1 ? '1 cliente' : `${rating.distinctCustomers} clientes`;
  return (
    <span className="rating" aria-label={`Nota ${rating.average.toLocaleString('es-CL')} de 5, según ${people}`}>
      <strong>{rating.average.toLocaleString('es-CL', { minimumFractionDigits: 1 })}</strong>
      <Stars value={rating.average} />
      <span className="muted small">{people}</span>
    </span>
  );
}
