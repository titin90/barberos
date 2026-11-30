'use client';

import { useEffect, useState } from 'react';
import { removePushSubscription, savePushSubscription } from '@/lib/actions/push';

type State = 'loading' | 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on' | 'working';

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function PushToggle({ audience }: { audience: 'customer' | 'barber' }) {
  const [state, setState] = useState<State>('loading');
  const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next: State;
      if (!vapid || !('serviceWorker' in navigator)) next = 'unsupported';
      else if (!('PushManager' in window)) next = isIos() && !isStandalone() ? 'ios-install' : 'unsupported';
      else if (Notification.permission === 'denied') next = 'denied';
      else {
        const reg = await navigator.serviceWorker.getRegistration();
        next = (await reg?.pushManager.getSubscription()) ? 'on' : 'off';
      }
      if (!cancelled) setState(next);
    })();
    return () => { cancelled = true; };
  }, [vapid]);

  async function enable() {
    if (!vapid) return;
    setState('working');
    try {
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register('/sw.js'));
      await navigator.serviceWorker.ready;
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return setState(permission === 'denied' ? 'denied' : 'off');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapid) });
      const res = await savePushSubscription(sub.toJSON());
      setState(res.ok ? 'on' : 'off');
    } catch {
      setState('off');
    }
  }

  async function disable() {
    setState('working');
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setState('off');
  }

  const what = audience === 'customer'
    ? 'Te recordamos tu hora y te preguntamos si te atendieron.'
    : 'Te avisamos de reservas nuevas, cancelaciones y citas por marcar.';

  if (state === 'loading' || state === 'unsupported') return null;
  return (
    <section className="panel push-card">
      <div className="row">
        <strong>Avisos en este teléfono</strong>
        {state === 'on' && <button type="button" className="link-btn small" onClick={disable}>Desactivar</button>}
      </div>
      {state === 'on' && <p className="small muted">Activados. {what}</p>}
      {(state === 'off' || state === 'working') && (
        <>
          <p className="small muted">{what}</p>
          <button type="button" className="btn btn-small" onClick={enable} disabled={state === 'working'}>
            {state === 'working' ? 'Activando…' : 'Activar avisos'}
          </button>
        </>
      )}
      {state === 'denied' && <p className="small muted">Bloqueaste los avisos para este sitio. Actívalos en los ajustes del navegador.</p>}
      {state === 'ios-install' && (
        <p className="small muted">En iPhone, los avisos funcionan con la app instalada: toca Compartir y luego «Agregar a inicio». Después ábrela desde el ícono.</p>
      )}
    </section>
  );
}
