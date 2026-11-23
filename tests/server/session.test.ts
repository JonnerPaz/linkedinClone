import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { MiddlewareNext } from 'astro';
import { createContext } from 'astro/middleware';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeRepository } from '../../src/lib/server';
import {
  clearSessionCookie,
  getSessionCookieOptions,
  getSessionUser,
  getSessionUserId,
  SESSION_MAX_AGE_SECONDS,
  setSessionCookie,
} from '../../src/lib/server/session';
import { SESSION_COOKIE_NAME } from '../../src/lib/shared/session';
import { onRequest } from '../../src/middleware';

const SEED_SOURCE = path.resolve(process.cwd(), 'data/seed.json');

function createTestContext(cookieHeader?: string) {
  const headers = new Headers();
  if (cookieHeader !== undefined) {
    headers.set('cookie', cookieHeader);
  }

  return createContext({
    request: new Request('http://localhost/', { headers }),
    defaultLocale: 'es',
    locals: { user: null },
  });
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

  it('devuelve null en getSessionUserId cuando falta la cookie', () => {
    const context = createTestContext();
    expect(getSessionUserId(context.cookies)).toBeNull();
  });

  it('devuelve null en getSessionUserId cuando la cookie está vacía o tiene solo espacios', () => {
    const emptyCtx = createTestContext(`${SESSION_COOKIE_NAME}=`);
    const blankCtx = createTestContext(`${SESSION_COOKIE_NAME}=   `);

    expect(getSessionUserId(emptyCtx.cookies)).toBeNull();
    expect(getSessionUserId(blankCtx.cookies)).toBeNull();
  });

  it('recorta espacios en getSessionUserId cuando la cookie tiene un id válido', () => {
    const context = createTestContext(`${SESSION_COOKIE_NAME}=  user-ana  `);
    expect(getSessionUserId(context.cookies)).toBe('user-ana');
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
    setSessionCookie(context.cookies, 'user-ana');

    const headers = Array.from(context.cookies.headers());
    expect(headers).toHaveLength(1);
    expect(headers[0]).toContain(`${SESSION_COOKIE_NAME}=user-ana`);
    expect(headers[0]).toContain('Max-Age=604800');
    expect(headers[0]).toContain('Path=/');
    expect(headers[0]).toContain('HttpOnly');
    expect(headers[0]).toContain('SameSite=Lax');
    expect(headers[0]).not.toContain('Secure');
  });

  it('incluye el atributo Secure cuando NODE_ENV es production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const context = createTestContext();

    setSessionCookie(context.cookies, 'user-ana');

    const headers = Array.from(context.cookies.headers());
    expect(headers).toHaveLength(1);
    expect(headers[0]).toContain('Secure');
  });

  it('elimina la cookie con Path=/ en clearSessionCookie', () => {
    const context = createTestContext(`${SESSION_COOKIE_NAME}=user-ana`);
    expect(context.cookies.get(SESSION_COOKIE_NAME)?.value).toBe('user-ana');

    clearSessionCookie(context.cookies);

    const headers = Array.from(context.cookies.headers());
    expect(headers).toHaveLength(1);
    expect(headers[0]).toContain(`${SESSION_COOKIE_NAME}=deleted`);
    expect(headers[0]).toContain('Path=/');
    expect(headers[0]).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
    expect(context.cookies.get(SESSION_COOKIE_NAME)).toBeUndefined();
  });

  it('resuelve el UserProfile en getSessionUser para un usuario existente', async () => {
    const context = createTestContext(`${SESSION_COOKIE_NAME}=user-ana`);
    const user = await getSessionUser(context.cookies);

    expect(user).not.toBeNull();
    expect(user?.id).toBe('user-ana');
    expect(user?.name).toBe('Ana Torres');
  });

  it('devuelve null en getSessionUser si la cookie falta, está vacía o el usuario no existe', async () => {
    const missingCtx = createTestContext();
    const blankCtx = createTestContext(`${SESSION_COOKIE_NAME}=   `);
    const staleCtx = createTestContext(
      `${SESSION_COOKIE_NAME}=user-inexistente`
    );

    await expect(getSessionUser(missingCtx.cookies)).resolves.toBeNull();
    await expect(getSessionUser(blankCtx.cookies)).resolves.toBeNull();
    await expect(getSessionUser(staleCtx.cookies)).resolves.toBeNull();
  });

  it('middleware carga context.locals.user con el perfil válido y llama a next()', async () => {
    const context = createTestContext(`${SESSION_COOKIE_NAME}=user-luis`);
    const expectedResponse = new Response('ok', { status: 200 });
    const next = vi.fn<MiddlewareNext>(async () => expectedResponse);

    const response = await onRequest(context, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(response).toBe(expectedResponse);
    expect(context.locals.user).not.toBeNull();
    expect(context.locals.user?.id).toBe('user-luis');
    expect(context.locals.user?.name).toBe('Luis Mendoza');
  });

  it('middleware asigna null en context.locals.user ante cookie ausente, vacía o inexistente', async () => {
    for (const cookie of [
      undefined,
      `${SESSION_COOKIE_NAME}=  `,
      `${SESSION_COOKIE_NAME}=desconocido`,
    ]) {
      const context = createTestContext(cookie);
      const expectedResponse = new Response('ok', { status: 200 });
      const next = vi.fn<MiddlewareNext>(async () => expectedResponse);

      const response = await onRequest(context, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(response).toBe(expectedResponse);
      expect(context.locals.user).toBeNull();
    }
  });
});
