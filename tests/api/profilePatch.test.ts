import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getRepository } from '../../src/lib/server';
import type { ProfileUpdateInput, UserProfile } from '../../src/lib/types';
import { PATCH } from '../../src/pages/api/profiles/[id]';
import { createApiContext, useTempRepository } from './helpers';

function toInput(user: UserProfile): ProfileUpdateInput {
  return {
    name: user.name,
    headline: user.headline,
    photoUrl: user.photoUrl,
    about: user.about,
    location: user.location,
    experience: user.experience,
    education: user.education,
    skills: user.skills,
  };
}

describe('PATCH /api/profiles/[id]', () => {
  let cleanup: () => void;
  let ana: UserProfile;
  let carlos: UserProfile;

  beforeEach(async () => {
    ({ cleanup } = useTempRepository());
    const users = await getRepository().listUsers();
    ana = users.find((user) => user.id === 'user-ana') ?? users[0];
    carlos = users.find((user) => user.id !== ana.id) as UserProfile;
  });

  afterEach(() => {
    cleanup();
  });

  function patch(
    id: string,
    body: unknown,
    user: UserProfile | null,
    extra: { rawBody?: string } = {}
  ) {
    return PATCH(
      createApiContext({
        url: `http://localhost/api/profiles/${id}`,
        method: 'PATCH',
        params: { id },
        body: extra.rawBody === undefined ? body : undefined,
        rawBody: extra.rawBody,
        user,
      })
    );
  }

  it('actualiza el perfil propio y devuelve el perfil actualizado', async () => {
    const response = await patch(
      ana.id,
      { ...toInput(ana), headline: '  Nuevo   titular  ', skills: ['Astro'] },
      ana
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.headline).toBe('Nuevo titular');
    expect(body.data.skills).toEqual(['Astro']);
    expect(body.data.id).toBe(ana.id);

    const stored = await getRepository().getUser(ana.id);
    expect(stored?.headline).toBe('Nuevo titular');
    expect(stored?.updatedAt >= ana.updatedAt).toBe(true);
  });

  it('responde 401 UNAUTHORIZED sin sesión y no modifica nada', async () => {
    const response = await patch(
      ana.id,
      { ...toInput(ana), headline: 'Intruso' },
      null
    );
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error.code).toBe('UNAUTHORIZED');
    expect((await getRepository().getUser(ana.id))?.headline).toBe(
      ana.headline
    );
  });

  it('responde 403 FORBIDDEN al editar el perfil de otra persona', async () => {
    const response = await patch(
      ana.id,
      { ...toInput(ana), headline: 'Hackeado' },
      carlos
    );
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('FORBIDDEN');
    expect((await getRepository().getUser(ana.id))?.headline).toBe(
      ana.headline
    );
  });

  it('responde 404 si el perfil no existe', async () => {
    const response = await patch('nadie', toInput(ana), ana);

    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe('NOT_FOUND');
  });

  it('responde 422 con fieldErrors por campo si los datos son inválidos', async () => {
    const response = await patch(
      ana.id,
      {
        ...toInput(ana),
        name: 'A',
        photoUrl: 'javascript:alert(1)',
        experience: [{ id: 'x', role: '', company: 'Z', startDate: 'mal' }],
        skills: ['Astro', 'astro'],
      },
      ana
    );
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(body.error.fieldErrors)).toEqual(
      expect.arrayContaining([
        'name',
        'photoUrl',
        'experience.0.role',
        'experience.0.company',
        'experience.0.startDate',
        'skills.1',
      ])
    );
    expect((await getRepository().getUser(ana.id))?.name).toBe(ana.name);
  });

  it('responde 422 si el cuerpo no es un objeto JSON', async () => {
    const notJson = await patch(ana.id, null, ana, { rawBody: '{roto' });
    const array = await patch(ana.id, null, ana, { rawBody: '[1]' });

    expect(notJson.status).toBe(422);
    expect(array.status).toBe(422);
    expect((await notJson.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('tolera elementos nulos o no objeto dentro de las listas', async () => {
    const response = await patch(
      ana.id,
      { ...toInput(ana), experience: [null, 'texto'], education: [7] },
      ana
    );
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.error.fieldErrors['experience.0.role']).toBeDefined();
    expect(body.error.fieldErrors['education.0.degree']).toBeDefined();
  });

  it('genera ids para filas nuevas sin id', async () => {
    const response = await patch(
      ana.id,
      {
        ...toInput(ana),
        skills: [],
        education: [
          {
            id: '',
            degree: 'Curso de Astro',
            institution: 'Escuela Web',
            startYear: 2025,
            endYear: null,
          },
        ],
      },
      ana
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.education[0].id).not.toBe('');
  });
});
