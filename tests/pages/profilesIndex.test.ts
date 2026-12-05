import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getRepository } from '../../src/lib/server';
import ProfilesIndexPage from '../../src/pages/perfiles/index.astro';
import { createPageContainer, useTempSeed } from './helpers';

describe('Página /perfiles (SSR)', () => {
  let cleanup: () => void;

  beforeEach(() => {
    ({ cleanup } = useTempSeed());
  });

  afterEach(() => {
    cleanup();
  });

  it('incluye en el HTML del servidor a todos los perfiles del seed', async () => {
    const container = await createPageContainer();
    const html = await container.renderToString(ProfilesIndexPage, {
      locals: { user: null },
    });
    const users = await getRepository().listUsers();

    expect(html).toContain('Perfiles profesionales');
    expect(users.length).toBeGreaterThan(0);
    for (const user of users) {
      expect(html).toContain(`href="/perfiles/${user.id}"`);
      expect(html).toContain(user.name);
    }
    expect(html).toContain(`${users.length} perfiles disponibles`);
    expect(html).not.toContain('Editar mi perfil');
  });

  it('muestra el acceso a editar y marca el perfil propio si hay sesión', async () => {
    const container = await createPageContainer();
    const user = (await getRepository().listUsers())[0];
    const html = await container.renderToString(ProfilesIndexPage, {
      locals: { user },
    });

    expect(html).toContain('href="/perfiles/editar"');
    expect(html).toContain('Tu perfil');
  });
});
