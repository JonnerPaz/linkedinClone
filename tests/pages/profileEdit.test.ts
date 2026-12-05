import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getRepository } from '../../src/lib/server';
import ProfileEditPage from '../../src/pages/perfiles/editar.astro';
import { createPageContainer, useTempSeed } from './helpers';

describe('Página /perfiles/editar (SSR)', () => {
  let cleanup: () => void;

  beforeEach(() => {
    ({ cleanup } = useTempSeed());
  });

  afterEach(() => {
    cleanup();
  });

  it('pide iniciar sesión (401) cuando no hay usuario activo', async () => {
    const container = await createPageContainer();
    const response = await container.renderToResponse(ProfileEditPage, {
      locals: { user: null },
    });
    const html = await response.text();

    expect(response.status).toBe(401);
    expect(html).toContain('Necesitás iniciar sesión');
    expect(html).not.toContain('<form');
    expect(html).toContain('href="/perfiles"');
  });

  it('renderiza el formulario precargado con los datos del usuario activo', async () => {
    const container = await createPageContainer();
    const user = (await getRepository().listUsers())[0];
    const response = await container.renderToResponse(ProfileEditPage, {
      locals: { user },
    });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain('Editar mi perfil');
    expect(html).toContain('aria-label="Editar perfil profesional"');
    expect(html).toContain(`value="${user.name}"`);
    expect(html).toContain('Guardar cambios');
    expect(html).toContain(`href="/perfiles/${user.id}"`);
  });

  it('usa los datos guardados y no una copia vieja de la sesión', async () => {
    const container = await createPageContainer();
    const repo = getRepository();
    const user = (await repo.listUsers())[0];
    await repo.updateProfile(user.id, {
      name: user.name,
      headline: 'Titular guardado',
      photoUrl: user.photoUrl,
      about: user.about,
      location: user.location,
      experience: user.experience,
      education: user.education,
      skills: user.skills,
    });

    const html = await container.renderToString(ProfileEditPage, {
      locals: { user },
    });

    expect(html).toContain('value="Titular guardado"');
  });

  it('responde 404 si el usuario de la sesión ya no existe', async () => {
    const container = await createPageContainer();
    const user = (await getRepository().listUsers())[0];
    const response = await container.renderToResponse(ProfileEditPage, {
      locals: { user: { ...user, id: 'fantasma' } },
    });

    expect(response.status).toBe(404);
    expect(await response.text()).toContain('Tu perfil no existe');
  });
});
