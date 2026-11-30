'use client';

import { useActionState, useCallback, useEffect, useState, useTransition } from 'react';
import { simulateWhatsAppAction, startLoginAction, type LoginStart } from '@/lib/actions/auth';
import { Message, Submit } from '@/app/_components/form';

const POLL_MS = 2000;

export function LoginForm({ next, simulate }: { next: string; simulate: boolean }) {
  const [start, setStart] = useState<LoginStart | null>(null);
  const [expired, setExpired] = useState(false);
  const [pending, startTransition] = useTransition();
  const [simState, simAction] = useActionState(simulateWhatsAppAction, null);

  const begin = () => startTransition(async () => {
    setExpired(false);
    setStart(await startLoginAction());
  });

  const poll = useCallback(async () => {
    const res = await fetch('/api/login/status', { method: 'POST' });
    if (!res.ok) return;
    const body = (await res.json()) as { status: string; needsName?: boolean };
    if (body.status === 'ok') {
      window.location.assign(body.needsName ? `/login/name?next=${encodeURIComponent(next)}` : next);
    } else if (body.status === 'expired') {
      setExpired(true);
    }
  }, [next]);

  const token = start && 'token' in start ? start.token : null;

  useEffect(() => {
    if (!token || expired) return;
    const id = window.setInterval(poll, POLL_MS);
    // Al volver desde WhatsApp, revisar de inmediato en vez de esperar el próximo ciclo.
    const onVisible = () => { if (document.visibilityState === 'visible') void poll(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [token, expired, poll]);

  if (start && 'error' in start) return <p className="notice notice-error" role="alert">{start.error}</p>;

  if (!token || expired) {
    return (
      <div className="stack">
        {expired && <p className="notice notice-error" role="alert">El código venció. Pide uno nuevo.</p>}
        <button type="button" className="btn btn-block btn-whatsapp" onClick={begin} disabled={pending}>
          {pending ? 'Preparando…' : 'Entrar con WhatsApp'}
        </button>
        <p className="small muted">
          Se abre WhatsApp con un mensaje listo para enviarnos. Así confirmamos que el número es tuyo, sin contraseñas y sin costo para ti.
        </p>
      </div>
    );
  }

  const waUrl = start && 'waUrl' in start ? start.waUrl : null;
  return (
    <div className="stack">
      <div className="login-code" aria-live="polite">
        <span className="small muted">Tu código</span>
        <strong>{token}</strong>
      </div>
      {waUrl ? (
        <a className="btn btn-block btn-whatsapp" href={waUrl} target="_blank" rel="noopener noreferrer">Abrir WhatsApp y enviar</a>
      ) : (
        <p className="notice small">WhatsApp no está configurado en este ambiente: usa la simulación de abajo.</p>
      )}
      <p className="small muted">Envía el mensaje tal como aparece. Vuelve a esta pantalla y entrarás solo. El código dura 10 minutos.</p>
      <p className="row small muted" role="status"><span className="dot-wait" aria-hidden /> Esperando tu mensaje…</p>

      {simulate && (
        <form action={simAction} className="stack notice notice-dev">
          <p className="small"><strong>Modo de prueba.</strong> Simula que este celular mandó el WhatsApp.</p>
          <div className="field">
            <label htmlFor="sim-phone">Celular</label>
            <input id="sim-phone" name="phone" type="tel" inputMode="tel" placeholder="9 1234 5678" required />
          </div>
          <Submit className="btn btn-quiet btn-small">Simular envío</Submit>
          <Message state={simState} />
        </form>
      )}
    </div>
  );
}
