'use client';

import { useState } from 'react';
import { slugify } from '@/lib/domain/slug';

export interface ProfileDefaults {
  displayName: string; slug: string; commune: string; address: string; instagram: string; bio: string;
}

export function ProfileFields({ defaults, lockSlugToName }: { defaults: ProfileDefaults; lockSlugToName: boolean }) {
  const [name, setName] = useState(defaults.displayName);
  const [slug, setSlug] = useState(defaults.slug);
  const [touched, setTouched] = useState(!lockSlugToName);
  const shownSlug = touched ? slug : slugify(name);

  return (
    <>
      <div className="field">
        <label htmlFor="displayName">Nombre que verán los clientes</label>
        <input id="displayName" name="displayName" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Nico Fades" />
      </div>
      <div className="field">
        <label htmlFor="slug">Dirección de tu perfil</label>
        <input id="slug" name="slug" required minLength={3} maxLength={40} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={shownSlug}
          onChange={(e) => { setTouched(true); setSlug(e.target.value.toLowerCase()); }} />
        <span className="hint">filo.cl/b/{shownSlug || 'tu-nombre'}. Es el link que compartes con tus clientes.</span>
      </div>
      <div className="field">
        <label htmlFor="commune">Comuna</label>
        <input id="commune" name="commune" required minLength={2} maxLength={60} defaultValue={defaults.commune} placeholder="Ej: Ñuñoa" />
      </div>
      <div className="field">
        <label htmlFor="address">Dirección del local (opcional)</label>
        <input id="address" name="address" maxLength={120} defaultValue={defaults.address} placeholder="Ej: Irarrázaval 2401, local 3" />
        <span className="hint">Si atiendes en tu casa puedes dejarlo vacío y enviarla por mensaje.</span>
      </div>
      <div className="field">
        <label htmlFor="instagram">Instagram (opcional)</label>
        <input id="instagram" name="instagram" maxLength={31} defaultValue={defaults.instagram} placeholder="@tuusuario" />
      </div>
      <div className="field">
        <label htmlFor="bio">Sobre ti (opcional)</label>
        <textarea id="bio" name="bio" maxLength={500} defaultValue={defaults.bio} placeholder="Qué cortes haces mejor, hace cuánto cortas, cómo trabajas." />
      </div>
    </>
  );
}
