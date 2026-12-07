import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeRepository, getRepository } from '../../src/lib/server';
import type { UserProfile } from '../../src/lib/types';
import ProfileDetailPage from '../../src/pages/perfiles/[id].astro';
import ProfilesIndexPage from '../../src/pages/perfiles/index.astro';
import { PATCH } from '../../src/pages/api/profiles/[id]';
import { createApiContext } from '../api/helpers';
import { createPageContainer, useTempSeed } from '../pages/helpers';

describe('Flujo de perfiles: editar → ver → recargar', () => {
  let dir: string;
  let cleanup: () => void;
  let ana: UserProfile;

  beforeEach(async () => {
    ({ dir, cleanup } = useTempSeed());
    ana = (await getRepository().getUser('user-ana')) as UserProfile;
  });

  afterEach(() => {
    cleanup();
  });

  async function saveAs(user: UserProfile, patch: Record<string, unknown>) {
    const { id, createdAt, updatedAt, ...input } = user;
    void id;
    void createdAt;
    void updatedAt;
    return PATCH(
      createApiContext({
        url: `http://localhost/api/profiles/${user.id}`,
        method: 'PATCH',
        params: { id: user.id },
        body: { ...input, ...patch },
        user,
      })
    );
  }

  it('los cambios guardados se ven en el perfil público, el listado y el disco', async () => {
    const response = await saveAs(ana, {
      headline: 'Titular desde el flujo',
      location: 'Mendoza, Argentina',
      skills: ['Astro', 'Accesibilidad', 'SSR'],
      experience: [
        {
          id: '',
          role: 'Tech Lead',
          company: 'Empresa Nueva',
          startDate: '2025-01',
          endDate: null,
          description: 'Liderazgo técnico.',
        },
      ],
    });
    expect(response.status).toBe(200);

    const container = await createPageContainer();
    const detail = await container.renderToString(ProfileDetailPage, {
      params: { id: ana.id },
      locals: { user: null },
    });

    expect(detail).toContain('Titular desde el flujo');
    expect(detail).toContain('Mendoza, Argentina');
    expect(detail).toContain('Tech Lead');
    expect(detail).toContain('Empresa Nueva');
    expect(detail).toContain('ene 2025 – Actualidad');
    expect(detail).toContain('SSR');
    expect(detail).not.toContain('Senior Frontend Engineer');

    const index = await container.renderToString(ProfilesIndexPage, {
      locals: { user: null },
    });
    expect(index).toContain('Titular desde el flujo');

    const raw = fs.readFileSync(path.join(dir, 'db.json'), 'utf8');
    expect(raw).toContain('Titular desde el flujo');
  });

  it('los cambios sobreviven a reiniciar la aplicación (nuevo repositorio)', async () => {
    await saveAs(ana, { headline: 'Persistente tras reinicio' });

    closeRepository();
    const reloaded = await getRepository().getUser(ana.id);

    expect(reloaded?.headline).toBe('Persistente tras reinicio');
    expect(reloaded?.createdAt).toBe(ana.createdAt);
    expect(reloaded?.updatedAt >= ana.updatedAt).toBe(true);
  });

  it('un intento rechazado no altera lo que muestra el perfil', async () => {
    const response = await saveAs(ana, {
      name: 'A',
      headline: 'No debería guardarse',
    });
    expect(response.status).toBe(422);

    const container = await createPageContainer();
    const detail = await container.renderToString(ProfileDetailPage, {
      params: { id: ana.id },
      locals: { user: null },
    });

    expect(detail).toContain(ana.name);
    expect(detail).not.toContain('No debería guardarse');
  });

  it('editar un perfil no modifica los de otras personas', async () => {
    const before = await getRepository().listUsers();
    await saveAs(ana, { headline: 'Solo cambia Ana' });
    const after = await getRepository().listUsers();

    for (const user of after) {
      const previous = before.find((item) => item.id === user.id);
      if (user.id === ana.id) {
        expect(user.headline).toBe('Solo cambia Ana');
      } else {
        expect(user).toEqual(previous);
      }
    }
  });
});
