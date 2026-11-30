import type { Metadata } from 'next';
import { and, asc, eq } from 'drizzle-orm';
import { requireBarber } from '@/lib/auth/session';
import { addServiceAction, removeServiceAction } from '@/lib/actions/barber';
import { db } from '@/lib/db/client';
import { services } from '@/lib/db/schema';
import { fmtClp, fmtDuration } from '@/app/_components/format';
import { ActionForm, Submit } from '@/app/_components/form';

export const metadata: Metadata = { title: 'Servicios' };

const DURATIONS = [15, 20, 30, 40, 45, 60, 75, 90, 120];

export default async function ServicesPage() {
  const { barber } = await requireBarber('/barber/services');
  const list = await db.select().from(services).where(and(eq(services.barberId, barber.id), eq(services.active, true))).orderBy(asc(services.durationMin));

  return (
    <div className="stack-l">
      <h1 style={{ fontSize: 'var(--text-xl)' }}>Servicios</h1>

      {list.length === 0 ? (
        <p className="muted">Agrega lo que ofreces. La duración define qué horas se pueden reservar.</p>
      ) : (
        <div className="panel divided" style={{ paddingBlock: 0 }}>
          {list.map((s) => (
            <div key={s.id} className="service-row">
              <div>
                <strong>{s.name}</strong>
                <p className="small muted">{fmtDuration(s.durationMin)}{s.priceClp !== null && `, ${fmtClp(s.priceClp)}`}</p>
              </div>
              <form action={removeServiceAction}>
                <input type="hidden" name="serviceId" value={s.id} />
                <button type="submit" className="link-btn small">Quitar</button>
              </form>
            </div>
          ))}
        </div>
      )}

      <section className="stack">
        <h2 style={{ fontSize: 'var(--text-l)' }}>Agregar servicio</h2>
        <ActionForm action={addServiceAction}>
          <div className="field">
            <label htmlFor="name">Nombre</label>
            <input id="name" name="name" required minLength={2} maxLength={60} placeholder="Ej: Corte + barba" />
          </div>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="durationMin">Duración</label>
              <select id="durationMin" name="durationMin" defaultValue="45">
                {DURATIONS.map((d) => <option key={d} value={d}>{fmtDuration(d)}</option>)}
              </select>
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="priceClp">Precio (opcional)</label>
              <input id="priceClp" name="priceClp" inputMode="numeric" placeholder="12000" />
            </div>
          </div>
          <p className="small muted">El precio es referencial: el cliente te paga en el local.</p>
          <Submit className="btn btn-block">Agregar servicio</Submit>
        </ActionForm>
      </section>
    </div>
  );
}
