import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createContext } from 'astro/middleware';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeRepository, getRepository } from '../../src/lib/server';
import { hashSessionToken } from '../../src/lib/server/session';
import { SESSION_COOKIE_NAME } from '../../src/lib/shared/session';
import { POST as loginRoute } from '../../src/pages/api/auth/login';
import { POST as registerRoute } from '../../src/pages/api/auth/register';

const SEED_SOURCE = path.resolve(process.cwd(), 'data/seed.json');
const DEMO_PASSWORD = 'Demo1234!';

function createApiContext(options: {
  path: string;
  body?: unknown;
  rawBody?: string;
}) {
  const headers = new Headers();
  let body: string | undefined;

  if (options.rawBody !== undefined) {
    body = options.rawBody;
  } else if (options.body !== undefined) {
    body = JSON.stringify(options.body);
  }
  if (body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  return createContext({
    request: new Request(`http://localhost${options.path}`, {
      method: 'POST',
      headers,
      body,
    }),
    defaultLocale: 'es',
    locals: { user: null },
  });
}

function readSessionToken(context: ReturnType<typeof createApiContext>) {
  const headers = Array.from(context.cookies.headers());
  const sessionCookie = headers.find((header) =>
    header.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  if (!sessionCookie) {
    return null;
  }

  return decodeURIComponent(
    sessionCookie.split(';')[0].slice(SESSION_COOKIE_NAME.length + 1)
  );
}

describe('API de autenticación', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkedinclone-auth-'));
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

  describe('POST /api/auth/login', () => {
    it('inicia sesión con una cuenta demo y emite una cookie HttpOnly', async () => {
      const context = createApiContext({
        path: '/api/auth/login',
        body: { email: 'ana@conectapanas.dev', password: DEMO_PASSWORD },
      });

      const response = await loginRoute(context);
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

      const token = readSessionToken(context);
      expect(token).not.toBeNull();
      const session = await getRepository().findSession(
        hashSessionToken(token as string)
      );
      expect(session?.userId).toBe('user-ana');

      const cookieHeaders = Array.from(context.cookies.headers());
      expect(cookieHeaders[0]).toContain('HttpOnly');
      expect(cookieHeaders[0]).toContain('SameSite=Lax');
      expect(cookieHeaders[0]).toContain('Path=/');
      expect(cookieHeaders[0]).toContain('Max-Age=604800');
    });

    it('normaliza el email antes de buscar la credencial', async () => {
      const context = createApiContext({
        path: '/api/auth/login',
        body: { email: '  ANA@CONECTAPANAS.DEV  ', password: DEMO_PASSWORD },
      });

      const response = await loginRoute(context);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        data: { user: { id: 'user-ana' } },
      });
    });

    it('responde 401 genérico con contraseña incorrecta o email inexistente', async () => {
      for (const body of [
        { email: 'ana@conectapanas.dev', password: 'Incorrecta123!' },
        { email: 'nadie@conectapanas.dev', password: DEMO_PASSWORD },
      ]) {
        const context = createApiContext({ path: '/api/auth/login', body });
        const response = await loginRoute(context);

        expect(response.status).toBe(401);
        await expect(response.json()).resolves.toEqual({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Email o contraseña incorrectos.',
          },
        });
        expect(Array.from(context.cookies.headers())).toHaveLength(0);
      }
    });

    it('responde 422 para payloads inválidos', async () => {
      const cases: Array<[string, unknown]> = [
        ['vacío', {}],
        ['email inválido', { email: 'no-es-email', password: 'x' }],
        ['contraseña vacía', { email: 'ana@conectapanas.dev', password: '' }],
      ];

      for (const [label, body] of cases) {
        const context = createApiContext({ path: '/api/auth/login', body });
        const response = await loginRoute(context);

        expect(response.status, label).toBe(422);
        const payload = await response.json();
        expect(payload.error.code).toBe('VALIDATION_ERROR');
        expect(payload.error.fieldErrors).toBeTruthy();
        expect(Array.from(context.cookies.headers())).toHaveLength(0);
      }
    });

    it('responde 422 cuando el JSON está malformado', async () => {
      const context = createApiContext({
        path: '/api/auth/login',
        rawBody: '{invalid',
      });

      const response = await loginRoute(context);

      expect(response.status).toBe(422);
      await expect(response.json()).resolves.toMatchObject({
        error: { code: 'VALIDATION_ERROR' },
      });
    });
  });

  describe('POST /api/auth/register', () => {
    it('crea una cuenta, guarda la contraseña hasheada e inicia sesión', async () => {
      const context = createApiContext({
        path: '/api/auth/register',
        body: {
          name: '  Nueva   Persona ',
          email: '  NUEVA@CONECTAPANAS.DEV ',
          password: 'Segura123!',
        },
      });

      const response = await registerRoute(context);
      const body = await response.json();

      expect(response.status).toBe(201);
      expect(body).toMatchObject({
        data: {
          user: {
            name: 'Nueva Persona',
            headline: 'Miembro de ConectaPanas',
            photoUrl: null,
          },
        },
      });

      const user = body.data.user;
      const credential = await getRepository().findCredentialByEmail(
        'nueva@conectapanas.dev'
      );
      expect(credential?.userId).toBe(user.id);
      expect(credential?.passwordHash).toMatch(/^scrypt\$/);
      expect(credential?.passwordHash).not.toContain('Segura123!');
      expect(readSessionToken(context)).not.toBeNull();
    });

    it('permite iniciar sesión con la cuenta recién creada', async () => {
      const registerContext = createApiContext({
        path: '/api/auth/register',
        body: {
          name: 'Persona Nueva',
          email: 'persona@conectapanas.dev',
          password: 'Segura123!',
        },
      });
      await registerRoute(registerContext);

      const loginContext = createApiContext({
        path: '/api/auth/login',
        body: {
          email: 'persona@conectapanas.dev',
          password: 'Segura123!',
        },
      });
      const response = await loginRoute(loginContext);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        data: { user: { name: 'Persona Nueva' } },
      });
    });

    it('responde 409 EMAIL_TAKEN cuando el email ya existe', async () => {
      const context = createApiContext({
        path: '/api/auth/register',
        body: {
          name: 'Otra Ana',
          email: 'ANA@CONECTAPANAS.DEV',
          password: 'Segura123!',
        },
      });

      const response = await registerRoute(context);

      expect(response.status).toBe(409);
      await expect(response.json()).resolves.toEqual({
        error: {
          code: 'EMAIL_TAKEN',
          message: 'Ya existe una cuenta con este email.',
          fieldErrors: {
            email: 'Este email ya está registrado.',
          },
        },
      });
      expect(Array.from(context.cookies.headers())).toHaveLength(0);
    });

    it('responde 422 para nombre, email o contraseña inválidos', async () => {
      const cases: Array<[string, unknown, string]> = [
        [
          'nombre corto',
          { name: 'A', email: 'a@b.co', password: '12345678' },
          'name',
        ],
        [
          'email inválido',
          { name: 'Ana', email: 'ana', password: '12345678' },
          'email',
        ],
        [
          'contraseña corta',
          { name: 'Ana', email: 'ana@b.co', password: '123' },
          'password',
        ],
      ];

      for (const [label, body, field] of cases) {
        const context = createApiContext({
          path: '/api/auth/register',
          body,
        });
        const response = await registerRoute(context);

        expect(response.status, label).toBe(422);
        const payload = await response.json();
        expect(payload.error.fieldErrors[field]).toBeDefined();
        expect(Array.from(context.cookies.headers())).toHaveLength(0);
      }
    });
  });
});
