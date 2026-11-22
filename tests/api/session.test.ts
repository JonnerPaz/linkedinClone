import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createContext } from 'astro/middleware';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeRepository, JsonRepository } from '../../src/lib/server';
import { SESSION_COOKIE_NAME } from '../../src/lib/shared/session';
import type { UserProfile } from '../../src/lib/types';
import { DELETE, GET, POST } from '../../src/pages/api/session';

const SEED_SOURCE = path.resolve(process.cwd(), 'data/seed.json');

const PROFILE_ONLY_KEYS = [
  'about',
  'location',
  'experience',
  'education',
  'skills',
  'createdAt',
  'updatedAt',
] as const;

function createApiContext(options?: {
  method?: string;
  body?: string;
  cookie?: string;
  user?: UserProfile | null;
}) {
  const headers = new Headers();
  if (options?.cookie) {
    headers.set('cookie', options.cookie);
  }
  if (options?.body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  return createContext({
    request: new Request('http://localhost/api/session', {
      method: options?.method ?? 'GET',
      headers,
      body: options?.body,
    }),
    defaultLocale: 'es',
    locals: { user: options?.user ?? null },
  });
}

describe('Endpoint /api/session', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkedinclone-api-'));
    fs.copyFileSync(SEED_SOURCE, path.join(tempDir, 'seed.json'));
    vi.stubEnv('DATA_STORE', 'json');
    vi.stubEnv('DATA_DIR', tempDir);
    closeRepository();
  });

  afterEach(() => {
    closeRepository();
    vi.unstubAllEnvs();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  describe('GET /api/session', () => {
    it('devuelve { data: { user: null } } cuando no hay cookie activa', async () => {
      const context = createApiContext();
      const response = await GET(context);

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('application/json');
      await expect(response.json()).resolves.toEqual({
        data: { user: null },
      });
    });

    it('devuelve UserSummary sin campos privados cuando existe una cookie válida', async () => {
      const context = createApiContext({
        cookie: `${SESSION_COOKIE_NAME}=user-ana`,
      });
      const response = await GET(context);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body).toEqual({
        data: {
          user: {
            id: 'user-ana',
            name: 'Ana Torres',
            headline: 'Desarrolladora Frontend Senior · TypeScript & Astro',
            photoUrl: null,
          },
        },
      });

      for (const privateKey of PROFILE_ONLY_KEYS) {
        expect(body.data.user).not.toHaveProperty(privateKey);
      }
    });

    it('reutiliza context.locals.user cuando ya fue poblado por el middleware', async () => {
      const getUserSpy = vi.spyOn(JsonRepository.prototype, 'getUser');
      const localsUser: UserProfile = {
        id: 'user-maria',
        name: 'María Gómez',
        headline: 'Product Designer',
        photoUrl: '/avatars/maria.png',
        about: 'Privado',
        location: 'Montevideo',
        experience: [],
        education: [],
        skills: ['UX'],
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };

      const context = createApiContext({ user: localsUser });
      const response = await GET(context);
      const body = await response.json();

      expect(getUserSpy).not.toHaveBeenCalled();
      expect(response.status).toBe(200);
      expect(body).toEqual({
        data: {
          user: {
            id: 'user-maria',
            name: 'María Gómez',
            headline: 'Product Designer',
            photoUrl: '/avatars/maria.png',
          },
        },
      });
      for (const privateKey of PROFILE_ONLY_KEYS) {
        expect(body.data.user).not.toHaveProperty(privateKey);
      }
    });

    it('devuelve { data: { user: null } } cuando la cookie referencia un usuario inexistente', async () => {
      const context = createApiContext({
        cookie: `${SESSION_COOKIE_NAME}=user-desconocido`,
      });
      const response = await GET(context);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        data: { user: null },
      });
    });

    it('devuelve 500 INTERNAL_ERROR si falla la consulta al repositorio', async () => {
      vi.spyOn(JsonRepository.prototype, 'getUser').mockRejectedValueOnce(
        new Error('Fallo de lectura')
      );
      const context = createApiContext({
        cookie: `${SESSION_COOKIE_NAME}=user-ana`,
      });

      const response = await GET(context);

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toEqual({
        error: {
          code: 'INTERNAL_ERROR',
          message: expect.any(String),
        },
      });
    });
  });

  describe('POST /api/session', () => {
    it('inicia sesión con un userId válido, devuelve UserSummary y emite Set-Cookie', async () => {
      const context = createApiContext({
        method: 'POST',
        body: JSON.stringify({ userId: 'user-ana' }),
      });

      const response = await POST(context);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('application/json');
      expect(body).toEqual({
        data: {
          user: {
            id: 'user-ana',
            name: 'Ana Torres',
            headline: 'Desarrolladora Frontend Senior · TypeScript & Astro',
            photoUrl: null,
          },
        },
      });
      for (const privateKey of PROFILE_ONLY_KEYS) {
        expect(body.data.user).not.toHaveProperty(privateKey);
      }

      const cookieHeaders = Array.from(context.cookies.headers());
      expect(cookieHeaders).toHaveLength(1);
      expect(cookieHeaders[0]).toContain(`${SESSION_COOKIE_NAME}=user-ana`);
      expect(cookieHeaders[0]).toContain('HttpOnly');
      expect(cookieHeaders[0]).toContain('SameSite=Lax');
      expect(cookieHeaders[0]).toContain('Path=/');
      expect(cookieHeaders[0]).toContain('Max-Age=604800');
    });

    it('normaliza espacios alrededor de userId y guarda el id canónico en la cookie', async () => {
      const context = createApiContext({
        method: 'POST',
        body: JSON.stringify({ userId: '  user-luis  ' }),
      });

      const response = await POST(context);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.data.user.id).toBe('user-luis');
      const cookieHeaders = Array.from(context.cookies.headers());
      expect(cookieHeaders[0]).toContain(`${SESSION_COOKIE_NAME}=user-luis`);
    });

    it.each([
      ['objeto vacío', '{}'],
      ['userId vacío', JSON.stringify({ userId: '' })],
      ['userId con espacios', JSON.stringify({ userId: '   ' })],
      ['userId numérico', JSON.stringify({ userId: 123 })],
      ['JSON null', 'null'],
      ['JSON array', '[]'],
      ['JSON string', JSON.stringify('user-ana')],
    ])(
      'devuelve 422 VALIDATION_ERROR para payload inválido (%s)',
      async (_label, rawBody) => {
        const context = createApiContext({
          method: 'POST',
          body: rawBody,
        });

        const response = await POST(context);

        expect(response.status).toBe(422);
        await expect(response.json()).resolves.toEqual({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Revisá los campos marcados.',
            fieldErrors: {
              userId: 'Seleccioná un usuario válido.',
            },
          },
        });
        expect(Array.from(context.cookies.headers())).toHaveLength(0);
      }
    );

    it('devuelve 422 VALIDATION_ERROR cuando el cuerpo JSON está malformado', async () => {
      const context = createApiContext({
        method: 'POST',
        body: '{invalid-json',
      });

      const response = await POST(context);

      expect(response.status).toBe(422);
      await expect(response.json()).resolves.toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Revisá los campos marcados.',
          fieldErrors: {
            userId: 'Seleccioná un usuario válido.',
          },
        },
      });
      expect(Array.from(context.cookies.headers())).toHaveLength(0);
    });

    it('devuelve 404 NOT_FOUND cuando el usuario no existe y no emite cookie', async () => {
      const context = createApiContext({
        method: 'POST',
        body: JSON.stringify({ userId: 'user-inexistente' }),
      });

      const response = await POST(context);

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        error: {
          code: 'NOT_FOUND',
          message: expect.any(String),
        },
      });
      expect(Array.from(context.cookies.headers())).toHaveLength(0);
    });

    it('devuelve 500 INTERNAL_ERROR cuando el repositorio lanza una excepción', async () => {
      vi.spyOn(JsonRepository.prototype, 'getUser').mockRejectedValueOnce(
        new Error('Error inesperado')
      );
      const context = createApiContext({
        method: 'POST',
        body: JSON.stringify({ userId: 'user-ana' }),
      });

      const response = await POST(context);

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toEqual({
        error: {
          code: 'INTERNAL_ERROR',
          message: expect.any(String),
        },
      });
    });
  });

  describe('DELETE /api/session', () => {
    it('cierra una sesión activa devolviendo { data: { ok: true } } y eliminando la cookie', async () => {
      const context = createApiContext({
        method: 'DELETE',
        cookie: `${SESSION_COOKIE_NAME}=user-ana`,
      });

      const response = await DELETE(context);

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('application/json');
      await expect(response.json()).resolves.toEqual({
        data: { ok: true },
      });

      const cookieHeaders = Array.from(context.cookies.headers());
      expect(cookieHeaders).toHaveLength(1);
      expect(cookieHeaders[0]).toContain(`${SESSION_COOKIE_NAME}=deleted`);
      expect(cookieHeaders[0]).toContain('Path=/');
      expect(cookieHeaders[0]).toContain(
        'Expires=Thu, 01 Jan 1970 00:00:00 GMT'
      );
    });

    it('responde de forma idempotente cuando no hay cookie previa', async () => {
      const context = createApiContext({ method: 'DELETE' });
      const response = await DELETE(context);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        data: { ok: true },
      });

      const cookieHeaders = Array.from(context.cookies.headers());
      expect(cookieHeaders).toHaveLength(1);
      expect(cookieHeaders[0]).toContain('Path=/');
    });

    it('devuelve 500 INTERNAL_ERROR si falla la eliminación de la cookie', async () => {
      const context = createApiContext({ method: 'DELETE' });
      vi.spyOn(context.cookies, 'delete').mockImplementationOnce(() => {
        throw new Error('Cookie store failure');
      });

      const response = await DELETE(context);

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toEqual({
        error: {
          code: 'INTERNAL_ERROR',
          message: expect.any(String),
        },
      });
    });
  });
});
