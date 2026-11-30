import type { Metadata } from 'next';
import { requireBarber } from '@/lib/auth/session';
import { updateProfileAction } from '@/lib/actions/barber';
import { barberById } from '@/lib/data/barbers';
import { ActionForm, Submit } from '@/app/_components/form';
import { ProfileFields } from '../../profile-fields';

export const metadata: Metadata = { title: 'Perfil' };

export default async function ProfilePage() {
  const { barber: s } = await requireBarber('/barber/profile');
  const b = await barberById(s.id);
  if (!b) return null;
  return (
    <div className="stack-l">
      <h1 style={{ fontSize: 'var(--text-xl)' }}>Perfil</h1>
      <ActionForm action={updateProfileAction}>
        <ProfileFields lockSlugToName={false} defaults={{ displayName: b.displayName, slug: b.slug, commune: b.commune, address: b.address, instagram: b.instagram, bio: b.bio }} />
        <Submit className="btn btn-block">Guardar perfil</Submit>
      </ActionForm>
    </div>
  );
}
