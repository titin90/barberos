'use client';

import { useActionState } from 'react';
import { saveNameAction } from '@/lib/actions/auth';
import { Message, Submit } from '@/app/_components/form';

export function NameForm({ next, defaultName }: { next: string; defaultName: string }) {
  const [state, action] = useActionState(saveNameAction, null);
  return (
    <form action={action} className="stack">
      <input type="hidden" name="next" value={next} />
      <div className="field">
        <label htmlFor="name">Nombre y apellido</label>
        <input id="name" name="name" autoComplete="name" required maxLength={60} defaultValue={defaultName} autoFocus />
      </div>
      <Submit className="btn btn-block">Continuar</Submit>
      <Message state={state} />
    </form>
  );
}
