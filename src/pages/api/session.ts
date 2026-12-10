import type { APIRoute } from 'astro';
import { getSessionUser, destroySession } from '../../lib/server/session';
import { toUserSummary } from '../../lib/shared/session';
import type { ApiErrorBody, ApiResponse, UserSummary } from '../../lib/types';

export const prerender = false;

function jsonResponse<T>(body: ApiResponse<T>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

function errorResponse(status: number, error: ApiErrorBody['error']): Response {
  return jsonResponse<never>({ error }, status);
}

export const GET: APIRoute = async ({ cookies, locals }) => {
  try {
    const user = locals?.user ?? (await getSessionUser(cookies));

    return jsonResponse<{ user: UserSummary | null }>({
      data: {
        user: user ? toUserSummary(user) : null,
      },
    });
  } catch {
    return errorResponse(500, {
      code: 'INTERNAL_ERROR',
      message: 'No se pudo consultar la sesión activa.',
    });
  }
};

export const DELETE: APIRoute = async ({ cookies }) => {
  try {
    await destroySession(cookies);
    return jsonResponse<{ ok: true }>({
      data: { ok: true },
    });
  } catch {
    return errorResponse(500, {
      code: 'INTERNAL_ERROR',
      message: 'No se pudo cerrar la sesión.',
    });
  }
};
