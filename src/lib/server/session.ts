import crypto from 'node:crypto';
import type { AstroCookieSetOptions, AstroCookies } from 'astro';
import { SESSION_COOKIE_NAME } from '../shared/session';
import type { UserProfile } from '../types';
import { getRepository } from './index';
import type { Repository } from './repository';

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const SESSION_TTL_MS = SESSION_MAX_AGE_SECONDS * 1000;
const TOKEN_BYTES = 32;

export function isProductionCookie(): boolean {
  return (
    process.env.NODE_ENV === 'production' || import.meta.env?.PROD === true
  );
}

export function getSessionCookieOptions(
  isProd = isProductionCookie()
): AstroCookieSetOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: isProd,
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString('base64url');
}

export function getSessionToken(
  cookies: Pick<AstroCookies, 'get'>
): string | null {
  const rawValue = cookies.get(SESSION_COOKIE_NAME)?.value;
  if (typeof rawValue !== 'string') {
    return null;
  }

  const token = rawValue.trim();
  return token.length > 0 ? token : null;
}

export async function getSessionUser(
  cookies: Pick<AstroCookies, 'get'>,
  repository: Repository = getRepository()
): Promise<UserProfile | null> {
  const token = getSessionToken(cookies);
  if (!token) {
    return null;
  }

  const session = await repository.findSession(hashSessionToken(token));
  if (!session) {
    return null;
  }

  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    try {
      await repository.deleteSession(session.tokenHash);
    } catch {
      // La sesión vencida se ignora aunque no se pueda limpiar del store.
    }
    return null;
  }

  return repository.getUser(session.userId);
}

export function setSessionCookie(
  cookies: Pick<AstroCookies, 'set'>,
  token: string,
  isProd?: boolean
): void {
  cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(isProd));
}

export function clearSessionCookie(
  cookies: Pick<AstroCookies, 'delete'>
): void {
  cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}

export async function createSession(
  cookies: Pick<AstroCookies, 'set'>,
  userId: string,
  repository: Repository = getRepository(),
  isProd?: boolean
): Promise<string> {
  const now = new Date();
  const token = generateSessionToken();

  await repository.deleteExpiredSessions(now.toISOString());
  await repository.createSession({
    tokenHash: hashSessionToken(token),
    userId,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
  });

  setSessionCookie(cookies, token, isProd);
  return token;
}

export async function destroySession(
  cookies: Pick<AstroCookies, 'get' | 'delete'>,
  repository: Repository = getRepository()
): Promise<void> {
  const token = getSessionToken(cookies);
  if (token) {
    await repository.deleteSession(hashSessionToken(token));
  }
  clearSessionCookie(cookies);
}
