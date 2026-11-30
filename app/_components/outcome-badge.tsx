import type { Outcome } from '@/lib/domain/booking';

const LABEL: Record<Outcome, { text: string; tone: string }> = {
  pending: { text: 'Reservada', tone: 'status-ok' },
  completed: { text: 'Atendida', tone: 'status-ok' },
  cancelled_by_customer: { text: 'Cancelada por el cliente', tone: '' },
  cancelled_by_barber: { text: 'Cancelada por el barbero', tone: 'status-bad' },
  no_show: { text: 'No llegó', tone: 'status-bad' },
  barber_absent: { text: 'El barbero no atendió', tone: 'status-bad' },
  disputed: { text: 'En revisión', tone: 'status-wait' },
  unconfirmed: { text: 'Sin confirmar', tone: '' },
  unmarked: { text: 'Sin marcar', tone: '' },
};

export function OutcomeBadge({ outcome, upcoming }: { outcome: Outcome; upcoming?: boolean }) {
  const l = LABEL[outcome];
  return <span className={`status ${l.tone}`}>{outcome === 'pending' && !upcoming ? 'Por confirmar' : l.text}</span>;
}
