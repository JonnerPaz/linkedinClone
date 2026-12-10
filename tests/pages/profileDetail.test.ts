import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getRepository } from '../../src/lib/server';
import ProfileDetailPage from '../../src/pages/perfiles/[id].astro';
import { createPageContainer, useTempSeed } from './helpers';

describe('Página /perfiles/[id] (SSR)', () => {
  let cleanup: () => void;

  beforeEach(() => {
    ({ cleanup } = useTempSeed());
  });

  afterEach(() => {
    cleanup();
  });

  it('incluye en el HTML del servidor la información principal del perfil', async () => {
    const container = await createPageContainer();
    const user = (await getRepository().listUsers())[0];
    const response = await container.renderToResponse(ProfileDetailPage, {
      params: { id: user.id },
      locals: { user: null },
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain(user.name);
    expect(html).toContain(user.headline.replace(/&/g, '&amp;'));
    expect(html).toContain('id="presentacion"');
    expect(html).toContain('id="experiencia"');
    expect(html).toContain('id="formacion"');
    expect(html).toContain('id="habilidades"');
    expect(html).toContain(user.experience[0].role);
    expect(html).toContain(user.education[0].institution);
    expect(html).toContain(user.skills[0]);
    expect(html).toContain(`<title>${user.name}`);
    expect(html).not.toContain('Editar perfil');
  });

  it('muestra el acceso a editar al dueño del perfil', async () => {
    const container = await createPageContainer();
    const user = (await getRepository().listUsers())[0];
    const html = await container.renderToString(ProfileDetailPage, {
      params: { id: user.id },
      locals: { user },
    });

    expect(html).toContain('href="/perfiles/editar"');
    expect(html).toContain('Tu perfil');
  });

  it('no muestra el acceso a editar a otro usuario', async () => {
    const container = await createPageContainer();
    const [first, second] = await getRepository().listUsers();
    const html = await container.renderToString(ProfileDetailPage, {
      params: { id: first.id },
      locals: { user: second },
    });

    const main = html.split('<main')[1] ?? '';
    expect(main).not.toContain('Editar perfil');
  });

  it('responde 404 con un mensaje claro si el perfil no existe', async () => {
    const container = await createPageContainer();
    const response = await container.renderToResponse(ProfileDetailPage, {
      params: { id: 'no-existe' },
      locals: { user: null },
    });
    const html = await response.text();

    expect(response.status).toBe(404);
    expect(html).toContain('Perfil no encontrado');
    expect(html).toContain('href="/perfiles"');
  });

  it('refleja los cambios guardados al volver a consultar el perfil', async () => {
    const repo = getRepository();
    const user = (await repo.listUsers())[0];
    await repo.updateProfile(user.id, {
      name: user.name,
      headline: 'Titular actualizado',
      photoUrl: user.photoUrl,
      about: user.about,
      location: user.location,
      experience: user.experience,
      education: user.education,
      skills: user.skills,
    });

    const container = await createPageContainer();
    const html = await container.renderToString(ProfileDetailPage, {
      params: { id: user.id },
      locals: { user: null },
    });

    expect(html).toContain('Titular actualizado');
  });
});
