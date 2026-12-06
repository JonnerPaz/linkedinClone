import { describe, expect, it, vi } from 'vitest';
import {
  INVALID_RESPONSE_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  UPDATE_ERROR_FALLBACK,
  updateProfile,
} from '../../src/lib/client/profileApi';
import type { ProfileUpdateInput } from '../../src/lib/types';

const input: ProfileUpdateInput = {
  name: 'Ana Torres',
  headline: 'Frontend',
  photoUrl: null,
  about: '',
  location: '',
  experience: [],
  education: [],
  skills: [],
};

const profile = {
  ...input,
  id: 'user-ana',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('profileApi.updateProfile', () => {
  it('envía PATCH con JSON al perfil indicado', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: profile }));

    await updateProfile('user ana/1', input, fetchMock);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/profiles/user%20ana%2F1');
    expect(init.method).toBe('PATCH');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual(input);
  });

  it('devuelve el perfil actualizado cuando todo sale bien', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: profile }));
    const result = await updateProfile('user-ana', input, fetchMock);

    expect(result).toEqual({ ok: true, profile });
  });

  it('expone los errores por campo de una respuesta 422', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Revisá los campos marcados.',
            fieldErrors: { name: 'Muy corto', bad: 3, empty: '  ' },
          },
        },
        422
      )
    );
    const result = await updateProfile('user-ana', input, fetchMock);

    expect(result).toEqual({
      ok: false,
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Revisá los campos marcados.',
      fieldErrors: { name: 'Muy corto' },
    });
  });

  it('conserva el código y el mensaje de errores 401, 403 y 404', async () => {
    for (const [status, code] of [
      [401, 'UNAUTHORIZED'],
      [403, 'FORBIDDEN'],
      [404, 'NOT_FOUND'],
    ] as const) {
      const fetchMock = vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ error: { code, message: 'Msg' } }, status)
        );
      const result = await updateProfile('user-ana', input, fetchMock);

      expect(result).toMatchObject({ ok: false, status, code, message: 'Msg' });
    }
  });

  it('usa un mensaje genérico si el error no tiene formato conocido', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('<html>boom</html>', { status: 500 }));
    const result = await updateProfile('user-ana', input, fetchMock);

    expect(result).toMatchObject({
      ok: false,
      status: 500,
      code: null,
      message: UPDATE_ERROR_FALLBACK,
      fieldErrors: {},
    });
  });

  it('informa un error de red', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'));
    const result = await updateProfile('user-ana', input, fetchMock);

    expect(result).toMatchObject({
      ok: false,
      status: 0,
      message: NETWORK_ERROR_MESSAGE,
    });
  });

  it('rechaza una respuesta 200 con datos inválidos', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: { id: 1 } }));
    const result = await updateProfile('user-ana', input, fetchMock);

    expect(result).toMatchObject({
      ok: false,
      message: INVALID_RESPONSE_MESSAGE,
    });
  });
});
