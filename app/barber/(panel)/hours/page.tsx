import type { Metadata } from 'next';
import { and, asc, eq, gt } from 'drizzle-orm';
import { requireBarber } from '@/lib/auth/session';
import { addTimeOffAction, removeTimeOffAction, saveHoursAction, saveSlotSettingsAction } from '@/lib/actions/barber';
import { db } from '@/lib/db/client';
import { availabilityRules, barbers, timeOff } from '@/lib/db/schema';
import { MAX_BUFFER_MIN, SLOT_STEPS } from '@/lib/domain/slots';
import { localDate, minutesToHHMM } from '@/lib/domain/time';
import { fmtDay, fmtTime } from '@/app/_components/format';
import { ActionForm, Submit } from '@/app/_components/form';

export const metadata: Metadata = { title: 'Horario' };

// Lunes primero, como se piensa la semana en Chile.
const DAYS: [number, string][] = [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [0, 'Dom']];

export default async function HoursPage() {
  const { barber } = await requireBarber('/barber/hours');
  const [[settings], rules, offs] = await Promise.all([
    db.select({ step: barbers.slotStepMin, buffer: barbers.bufferMin }).from(barbers).where(eq(barbers.id, barber.id)),
    db.select().from(availabilityRules).where(eq(availabilityRules.barberId, barber.id)).orderBy(asc(availabilityRules.startMin)),
    db.select().from(timeOff).where(and(eq(timeOff.barberId, barber.id), gt(timeOff.endsAt, new Date()))).orderBy(asc(timeOff.startsAt)),
  ]);
  const value = (weekday: number, slot: number, key: 'startMin' | 'endMin') => {
    const r = rules.filter((x) => x.weekday === weekday)[slot];
    return r ? minutesToHHMM(r[key]) : '';
  };

  return (
    <div className="stack-l">
      <div className="stack" style={{ gap: 'var(--space-2)' }}>
        <h1 style={{ fontSize: 'var(--text-xl)' }}>Horario</h1>
        <p className="muted">Hasta dos tramos por día, por ejemplo mañana y tarde. Deja vacío el día que no atiendes.</p>
      </div>

      <section className="stack">
        <h2 style={{ fontSize: 'var(--text-l)' }}>Bloques</h2>
        <ActionForm action={saveSlotSettingsAction}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="slotStepMin">Tus horas parten cada</label>
              <select id="slotStepMin" name="slotStepMin" defaultValue={settings?.step ?? 20}>
                {SLOT_STEPS.map((m) => <option key={m} value={m}>{m} minutos</option>)}
              </select>
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="bufferMin">Descanso entre clientes</label>
              <select id="bufferMin" name="bufferMin" defaultValue={settings?.buffer ?? 0}>
                {Array.from({ length: MAX_BUFFER_MIN / 5 + 1 }, (_, i) => i * 5).map((m) => <option key={m} value={m}>{m === 0 ? 'Sin descanso' : `${m} minutos`}</option>)}
              </select>
            </div>
          </div>
          <p className="small muted">
            Ejemplo: con horas cada 20 minutos, si alguien toma las 17:20 un corte de 40, se ocupan 17:20 y 17:40, y las 17:00 y 18:00 siguen libres.
            El descanso agrega tiempo libre obligatorio antes y después de cada cliente.
          </p>
          <Submit className="btn btn-quiet btn-block">Guardar bloques</Submit>
        </ActionForm>
      </section>

      <h2 style={{ fontSize: 'var(--text-l)' }}>Días y horarios</h2>
      <ActionForm action={saveHoursAction}>
        <div className="hours-grid">
          {DAYS.map(([wd, label]) => (
            <div key={wd} className="hours-day">
              <strong>{label}</strong>
              <div className="stack" style={{ gap: 'var(--space-2)' }}>
                {[0, 1].map((slot) => (
                  <div key={slot} className="pair">
                    <input type="time" step={300} name={`d${wd}s${slot}start`} defaultValue={value(wd, slot, 'startMin')} aria-label={`${label}, tramo ${slot + 1}, desde`} />
                    <span className="muted small">a</span>
                    <input type="time" step={300} name={`d${wd}s${slot}end`} defaultValue={value(wd, slot, 'endMin')} aria-label={`${label}, tramo ${slot + 1}, hasta`} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <Submit className="btn btn-block">Guardar horario</Submit>
      </ActionForm>

      <section className="stack">
        <h2 style={{ fontSize: 'var(--text-l)' }}>Días libres y bloqueos</h2>
        {offs.length > 0 && (
          <div className="panel divided" style={{ paddingBlock: 0 }}>
            {offs.map((o) => (
              <div key={o.id} className="row between">
                <div>
                  <strong>{fmtDay(o.startsAt)}</strong>
                  <p className="small muted">{fmtTime(o.startsAt)} a {fmtTime(o.endsAt) === '00:00' ? '24:00' : fmtTime(o.endsAt)}{o.note && `, ${o.note}`}</p>
                </div>
                <form action={removeTimeOffAction}>
                  <input type="hidden" name="timeOffId" value={o.id} />
                  <button type="submit" className="link-btn small">Quitar</button>
                </form>
              </div>
            ))}
          </div>
        )}
        <ActionForm action={addTimeOffAction}>
          <div className="field">
            <label htmlFor="date">Día</label>
            <input id="date" name="date" type="date" required min={localDate(new Date())} />
          </div>
          <div className="row">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="start">Desde</label>
              <input id="start" name="start" type="time" step={300} />
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="end">Hasta</label>
              <input id="end" name="end" type="time" step={300} />
            </div>
          </div>
          <p className="small muted">Sin horas, se bloquea el día completo.</p>
          <div className="field">
            <label htmlFor="note">Nota para ti (opcional)</label>
            <input id="note" name="note" maxLength={80} placeholder="Ej: médico" />
          </div>
          <Submit className="btn btn-quiet btn-block">Bloquear</Submit>
        </ActionForm>
      </section>
    </div>
  );
}
