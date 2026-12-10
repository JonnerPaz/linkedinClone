import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createContext } from 'astro/middleware';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeRepository,
  getRepository,
  JsonRepository,
} from '../../src/lib/server';
import { hashSessionToken } from '../../src/lib/server/session';
import { SESSION_COOKIE_NAME } from '../../src/lib/shared/session';
import type { UserProfile } from '../../src/lib/types';
import { DELETE, GET } from '../../src/pages/api/session';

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

async function createTestSession(userId = 'user-ana'): Promise<{
  token: string;
  cookie: string;
}> {
  const token = 'test-session-token';
  await getRepository().createSession({
    tokenHash: hashSessionToken(token),
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  });

  return {
    token,
    cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
  };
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

    it('devuelve UserSummary sin campos privados cuando existe una sesión válida', async () => {
      const { cookie } = await createTestSession();
      const context = createApiContext({ cookie });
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

    it('devuelve { data: { user: null } } cuando el token no existe o expiró', async () => {
      const unknownContext = createApiContext({
        cookie: `${SESSION_COOKIE_NAME}=token-desconocido`,
      });
      await expect(GET(unknownContext).then((r) => r.json())).resolves.toEqual({
        data: { user: null },
      });

      const token = 'expired-token';
      await getRepository().createSession({
        tokenHash: hashSessionToken(token),
        userId: 'user-ana',
        createdAt: new Date(Date.now() - 120_000).toISOString(),
        expiresAt: new Date(Date.now() - 60_000).toISOString(),
      });

      const expiredContext = createApiContext({
        cookie: `${SESSION_COOKIE_NAME}=${token}`,
      });
      await expect(GET(expiredContext).then((r) => r.json())).resolves.toEqual({
        data: { user: null },
      });
      await expect(
        getRepository().findSession(hashSessionToken(token))
      ).resolves.toBeNull();
    });

    it('devuelve 500 INTERNAL_ERROR si falla la consulta al repositorio', async () => {
      vi.spyOn(JsonRepository.prototype, 'getUser').mockRejectedValueOnce(
        new Error('Fallo de lectura')
      );
      const { cookie } = await createTestSession();
      const context = createApiContext({ cookie });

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

  describe('DELETE /api/session', () => {
    it('cierra una sesión activa, elimina el token y borra la cookie', async () => {
      const { token, cookie } = await createTestSession();
      const context = createApiContext({ method: 'DELETE', cookie });

      const response = await DELETE(context);

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('application/json');
      await expect(response.json()).resolves.toEqual({
        data: { ok: true },
      });
      await expect(
        getRepository().findSession(hashSessionToken(token))
      ).resolves.toBeNull();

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
