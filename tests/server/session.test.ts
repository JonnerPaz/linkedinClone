import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { MiddlewareNext } from 'astro';
import { createContext } from 'astro/middleware';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeRepository, getRepository } from '../../src/lib/server';
import {
  clearSessionCookie,
  createSession,
  destroySession,
  getSessionCookieOptions,
  getSessionToken,
  getSessionUser,
  hashSessionToken,
  SESSION_MAX_AGE_SECONDS,
  setSessionCookie,
} from '../../src/lib/server/session';
import { SESSION_COOKIE_NAME } from '../../src/lib/shared/session';
import { onRequest } from '../../src/middleware';

const SEED_SOURCE = path.resolve(process.cwd(), 'data/seed.json');

function createTestContext(cookieHeader?: string, pathname = '/') {
  const headers = new Headers();
  if (cookieHeader !== undefined) {
    headers.set('cookie', cookieHeader);
  }

  return createContext({
    request: new Request(`http://localhost${pathname}`, { headers }),
    defaultLocale: 'es',
    locals: { user: null },
  });
}

function readTokenFromHeaders(context: ReturnType<typeof createTestContext>) {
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

async function createStoredSession(
  userId = 'user-ana',
  expiresAt = new Date(Date.now() + 60_000)
): Promise<string> {
  const token = `token-${Math.random().toString(36).slice(2)}`;
  await getRepository().createSession({
    tokenHash: hashSessionToken(token),
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: expiresAt.toISOString(),
  });
  return token;
}

describe('Sesión de servidor y middleware', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkedinclone-session-'));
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

  it('devuelve null en getSessionToken cuando falta o está vacía la cookie', () => {
    expect(getSessionToken(createTestContext().cookies)).toBeNull();
    expect(
      getSessionToken(createTestContext(`${SESSION_COOKIE_NAME}=`).cookies)
    ).toBeNull();
    expect(
      getSessionToken(createTestContext(`${SESSION_COOKIE_NAME}=   `).cookies)
    ).toBeNull();
  });

  it('recorta espacios en getSessionToken cuando la cookie tiene un token', () => {
    const context = createTestContext(`${SESSION_COOKIE_NAME}=  token-123  `);
    expect(getSessionToken(context.cookies)).toBe('token-123');
  });

  it('configura opciones y Set-Cookie no seguro fuera de producción', () => {
    vi.stubEnv('NODE_ENV', 'test');
    const options = getSessionCookieOptions();

    expect(options).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: false,
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    expect(SESSION_MAX_AGE_SECONDS).toBe(604800);

    const context = createTestContext();
    setSessionCookie(context.cookies, 'token-123');

    const headers = Array.from(context.cookies.headers());
    expect(headers).toHaveLength(1);
    expect(headers[0]).toContain(`${SESSION_COOKIE_NAME}=token-123`);
    expect(headers[0]).toContain('Max-Age=604800');
    expect(headers[0]).toContain('Path=/');
    expect(headers[0]).toContain('HttpOnly');
    expect(headers[0]).toContain('SameSite=Lax');
    expect(headers[0]).not.toContain('Secure');
  });

  it('incluye el atributo Secure cuando NODE_ENV es production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const context = createTestContext();

    setSessionCookie(context.cookies, 'token-123');

    const headers = Array.from(context.cookies.headers());
    expect(headers).toHaveLength(1);
    expect(headers[0]).toContain('Secure');
  });

  it('elimina la cookie con Path=/ en clearSessionCookie', () => {
    const context = createTestContext(`${SESSION_COOKIE_NAME}=token-123`);
    expect(context.cookies.get(SESSION_COOKIE_NAME)?.value).toBe('token-123');

    clearSessionCookie(context.cookies);

    const headers = Array.from(context.cookies.headers());
    expect(headers).toHaveLength(1);
    expect(headers[0]).toContain(`${SESSION_COOKIE_NAME}=deleted`);
    expect(headers[0]).toContain('Path=/');
    expect(headers[0]).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
    expect(context.cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();
  });

  it('createSession guarda el hash y emite un token opaco en la cookie', async () => {
    const context = createTestContext();

    const token = await createSession(
      context.cookies,
      'user-ana',
      getRepository(),
      false
    );

    expect(token.length).toBeGreaterThan(20);
    expect(readTokenFromHeaders(context)).toBe(token);
    const session = await getRepository().findSession(hashSessionToken(token));
    expect(session?.userId).toBe('user-ana');
    expect(session?.tokenHash).not.toBe(token);
    expect(session?.expiresAt).toBeTruthy();
    expect(Array.from(context.cookies.headers())[0]).toContain(token);
  });

  it('resuelve el UserProfile en getSessionUser para una sesión válida', async () => {
    const token = await createStoredSession();
    const context = createTestContext(`${SESSION_COOKIE_NAME}=${token}`);
    const user = await getSessionUser(context.cookies);

    expect(user).not.toBeNull();
    expect(user?.id).toBe('user-ana');
    expect(user?.name).toBe('Ana Torres');
  });

  it('devuelve null y limpia una sesión expirada', async () => {
    const token = await createStoredSession(
      'user-ana',
      new Date(Date.now() - 60_000)
    );
    const context = createTestContext(`${SESSION_COOKIE_NAME}=${token}`);

    await expect(getSessionUser(context.cookies)).resolves.toBeNull();
    await expect(
      getRepository().findSession(hashSessionToken(token))
    ).resolves.toBeNull();
  });

  it('devuelve null en getSessionUser si falta la cookie, está vacía o el token no existe', async () => {
    const missingCtx = createTestContext();
    const blankCtx = createTestContext(`${SESSION_COOKIE_NAME}=   `);
    const unknownCtx = createTestContext(
      `${SESSION_COOKIE_NAME}=token-inexistente`
    );

    await expect(getSessionUser(missingCtx.cookies)).resolves.toBeNull();
    await expect(getSessionUser(blankCtx.cookies)).resolves.toBeNull();
    await expect(getSessionUser(unknownCtx.cookies)).resolves.toBeNull();
  });

  it('destroySession elimina el registro y borra la cookie', async () => {
    const token = await createStoredSession();
    const context = createTestContext(`${SESSION_COOKIE_NAME}=${token}`);

    await destroySession(context.cookies);

    await expect(
      getRepository().findSession(hashSessionToken(token))
    ).resolves.toBeNull();
    expect(Array.from(context.cookies.headers())[0]).toContain(
      `${SESSION_COOKIE_NAME}=deleted`
    );
  });

  it('middleware carga context.locals.user con una sesión válida y llama a next()', async () => {
    const token = await createStoredSession('user-luis');
    const context = createTestContext(
      `${SESSION_COOKIE_NAME}=${token}`,
      '/app'
    );
    const expectedResponse = new Response('ok', { status: 200 });
    const next = vi.fn<MiddlewareNext>(async () => expectedResponse);

    const response = await onRequest(context, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(response).toBe(expectedResponse);
    expect(context.locals.user).not.toBeNull();
    expect(context.locals.user?.id).toBe('user-luis');
    expect(context.locals.user?.name).toBe('Luis Mendoza');
  });

  it('middleware asigna null en context.locals.user ante sesión ausente o inválida', async () => {
    for (const cookie of [
      undefined,
      `${SESSION_COOKIE_NAME}=  `,
      `${SESSION_COOKIE_NAME}=desconocido`,
    ]) {
      const context = createTestContext(cookie, '/perfiles');
      const expectedResponse = new Response('ok', { status: 200 });
      const next = vi.fn<MiddlewareNext>(async () => expectedResponse);

      const response = await onRequest(context, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(response).toBe(expectedResponse);
      expect(context.locals.user).toBeNull();
    }
  });

  it('middleware redirige a /login?next=... en rutas privadas sin sesión', async () => {
    const context = createTestContext(undefined, '/ofertas/nueva');
    const next = vi.fn<MiddlewareNext>();

    const response = await onRequest(context, next);

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe(
      '/login?next=%2Fofertas%2Fnueva'
    );
  });
});
