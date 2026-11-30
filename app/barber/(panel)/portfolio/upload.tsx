'use client';

import { useActionState, useRef, useState, useTransition } from 'react';
import { uploadPhotoAction } from '@/lib/actions/barber';
import { Message } from '@/app/_components/form';

const MAX_SIDE = 1600;

/** Las fotos del celular pesan 3–8 MB: se achican en el teléfono antes de subirlas. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la foto'))), 'image/jpeg', 0.82));
}

export function PhotoUpload() {
  const [state, action] = useActionState(uploadPhotoAction, null);
  const [pending, startTransition] = useTransition();
  const [localError, setLocalError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLocalError(null);
    const fd = new FormData(e.currentTarget);
    const file = fd.get('photo');
    if (!(file instanceof File) || file.size === 0) return setLocalError('Elige una foto.');
    try {
      fd.set('photo', new File([await shrink(file)], 'photo.jpg', { type: 'image/jpeg' }));
    } catch {
      return setLocalError('No pudimos leer esa foto. Prueba con otra.');
    }
    startTransition(() => action(fd));
    formRef.current?.reset();
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="stack">
      <div className="field">
        <label htmlFor="photo">Foto de un corte tuyo</label>
        <input id="photo" name="photo" type="file" accept="image/*" required />
      </div>
      <div className="field">
        <label htmlFor="caption">Descripción (opcional)</label>
        <input id="caption" name="caption" maxLength={80} placeholder="Ej: mid fade con diseño" />
      </div>
      <button type="submit" className="btn btn-block" disabled={pending}>{pending ? 'Subiendo…' : 'Subir foto'}</button>
      {localError ? <p className="notice notice-error" role="alert">{localError}</p> : <Message state={state} />}
    </form>
  );
}
