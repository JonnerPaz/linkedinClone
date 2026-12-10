export const DEFAULT_AUTH_REDIRECT = '/app';

/**
 * Solo permite rutas internas relativas para evitar redirecciones abiertas.
 */
export function safeNextPath(
  value: string | null | undefined,
  fallback: string = DEFAULT_AUTH_REDIRECT
): string {
  if (typeof value !== 'string') {
    return fallback;
  }

  const next = value.trim();
  if (
    next.length === 0 ||
    !next.startsWith('/') ||
    next.startsWith('//') ||
    next.includes('\\') ||
    /[\u0000-\u001f]/.test(next)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(next, 'http://localhost');
    if (parsed.origin !== 'http://localhost') {
      return fallback;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
