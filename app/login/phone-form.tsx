'use client';

import { useActionState } from 'react';
import { phoneLoginAction } from '@/lib/actions/auth';
import { Message, Submit } from '@/app/_components/form';

export function PhoneLoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(phoneLoginAction, null);
  return (
    <form action={action} className="stack">
      <input type="hidden" name="next" value={next} />
      <div className="field">
        <label htmlFor="phone">Celular</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="9 1234 5678" required autoFocus />
      </div>
      <Submit className="btn btn-block" pendingText="Entrando…">Entrar</Submit>
      <Message state={state} />
    </form>
  );
}
