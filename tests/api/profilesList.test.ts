import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeRepository, getRepository } from '../../src/lib/server';
import { GET } from '../../src/pages/api/profiles';
import { createApiContext, useTempRepository } from './helpers';

describe('GET /api/profiles', () => {
  let cleanup: () => void;

  beforeEach(() => {
    ({ cleanup } = useTempRepository());
  });

  afterEach(() => {
    cleanup();
  });

  it('devuelve todos los perfiles del seed dentro de { data }', async () => {
    const response = await GET(
      createApiContext({ url: 'http://localhost/api/profiles' })
    );
    const body = await response.json();
    const expected = await getRepository().listUsers();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/json');
    expect(body.data).toHaveLength(expected.length);
    expect(body.data[0]).toMatchObject({
      id: expected[0].id,
      name: expected[0].name,
    });
    expect(body.data[0]).toHaveProperty('experience');
  });

  it('no exige sesión', async () => {
    const response = await GET(
      createApiContext({ url: 'http://localhost/api/profiles', user: null })
    );

    expect(response.status).toBe(200);
  });

  it('responde 500 con el formato de error si el repositorio falla', async () => {
    const repo = getRepository();
    vi.spyOn(repo, 'listUsers').mockRejectedValueOnce(new Error('boom'));

    const response = await GET(
      createApiContext({ url: 'http://localhost/api/profiles' })
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('boom');
    closeRepository();
  });
});
