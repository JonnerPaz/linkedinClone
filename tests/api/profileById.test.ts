import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeRepository, getRepository } from '../../src/lib/server';
import { GET } from '../../src/pages/api/profiles/[id]';
import { createApiContext, useTempRepository } from './helpers';

describe('GET /api/profiles/[id]', () => {
  let cleanup: () => void;

  beforeEach(() => {
    ({ cleanup } = useTempRepository());
  });

  afterEach(() => {
    cleanup();
  });

  it('devuelve el perfil completo dentro de { data }', async () => {
    const [user] = await getRepository().listUsers();
    const response = await GET(
      createApiContext({
        url: `http://localhost/api/profiles/${user.id}`,
        params: { id: user.id },
      })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toEqual(user);
  });

  it('responde 404 NOT_FOUND si el perfil no existe', async () => {
    const response = await GET(
      createApiContext({
        url: 'http://localhost/api/profiles/nadie',
        params: { id: 'nadie' },
      })
    );
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });

  it('responde 404 si falta el id', async () => {
    const response = await GET(
      createApiContext({ url: 'http://localhost/api/profiles/', params: {} })
    );

    expect(response.status).toBe(404);
  });

  it('responde 500 con el formato de error si el repositorio falla', async () => {
    vi.spyOn(getRepository(), 'getUser').mockRejectedValueOnce(
      new Error('boom')
    );

    const response = await GET(
      createApiContext({
        url: 'http://localhost/api/profiles/user-ana',
        params: { id: 'user-ana' },
      })
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
    closeRepository();
  });
});
