'use client';

import { useActionState } from 'react';
import { loginAction } from '@/lib/actions/auth';
import { formatPhone } from '@/lib/domain/phone';
import { Message, Submit } from '@/app/_components/form';

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(loginAction, null);
  const phone = state?.phone;

  if (state?.step !== 'code' || !phone) {
    return (
      <form action={action} className="stack">
        <div className="field">
          <label htmlFor="phone">Tu celular</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="9 1234 5678" required defaultValue={phone ?? ''} />
          <span className="hint">Te enviamos un código de 6 dígitos. No usamos tu número para publicidad.</span>
        </div>
        <Submit className="btn btn-block" pendingText="Enviando…">Enviar código</Submit>
        <Message state={state} />
      </form>
    );
  }

  return (
    <div className="stack">
      <form action={action} className="stack">
        <input type="hidden" name="intent" value="verify" />
        <input type="hidden" name="phone" value={phone} />
        <input type="hidden" name="next" value={next} />
        <div className="field">
          <label htmlFor="code">Código enviado al {formatPhone(phone)}</label>
          <input id="code" name="code" className="code-input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus />
        </div>
        {state.devCode && <p className="notice notice-dev small">Modo de prueba: tu código es <strong>{state.devCode}</strong>.</p>}
        <Submit className="btn btn-block" pendingText="Revisando…">Entrar</Submit>
        <Message state={state} />
      </form>
      <form action={action}>
        <input type="hidden" name="phone" value={phone} />
        <button type="submit" className="link-btn small">Enviar otro código</button>
      </form>
    </div>
  );
}
