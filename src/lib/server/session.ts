import type { AstroCookieSetOptions, AstroCookies } from 'astro';
import { SESSION_COOKIE_NAME } from '../shared/session';
import type { UserProfile } from '../types';
import { getRepository } from './index';
import type { Repository } from './repository';

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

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

export function getSessionUserId(
  cookies: Pick<AstroCookies, 'get'>
): string | null {
  const rawValue = cookies.get(SESSION_COOKIE_NAME)?.value;
  if (typeof rawValue !== 'string') {
    return null;
  }

  const userId = rawValue.trim();
  return userId.length > 0 ? userId : null;
}

export async function getSessionUser(
  cookies: Pick<AstroCookies, 'get'>,
  repository: Repository = getRepository()
): Promise<UserProfile | null> {
  const userId = getSessionUserId(cookies);
  if (!userId) {
    return null;
  }

  return repository.getUser(userId);
}

export function setSessionCookie(
  cookies: Pick<AstroCookies, 'set'>,
  userId: string,
  isProd?: boolean
): void {
  cookies.set(SESSION_COOKIE_NAME, userId, getSessionCookieOptions(isProd));
}

export function clearSessionCookie(
  cookies: Pick<AstroCookies, 'delete'>
): void {
  cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}
