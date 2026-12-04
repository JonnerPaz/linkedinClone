import type { APIRoute } from 'astro';
import { getRepository } from '../../lib/server';
import {
  clearSessionCookie,
  getSessionUser,
  setSessionCookie,
} from '../../lib/server/session';
import { toUserSummary } from '../../lib/shared/session';
import {
  hasFieldErrors,
  normalizeString,
  validateSessionInput,
} from '../../lib/shared/validation';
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

export const POST: APIRoute = async ({ cookies, request }) => {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorResponse(422, {
      code: 'VALIDATION_ERROR',
      message: 'Revisa los campos marcados.',
      fieldErrors: {
        userId: 'Selecciona un usuario válido.',
      },
    });
  }

  const payload: { userId?: unknown } =
    rawBody !== null && typeof rawBody === 'object' && !Array.isArray(rawBody)
      ? (rawBody as { userId?: unknown })
      : {};

  const fieldErrors = validateSessionInput(payload);
  if (hasFieldErrors(fieldErrors)) {
    return errorResponse(422, {
      code: 'VALIDATION_ERROR',
      message: 'Revisa los campos marcados.',
      fieldErrors,
    });
  }

  const userId = normalizeString(payload.userId as string);

  try {
    const user = await getRepository().getUser(userId);
    if (!user) {
      return errorResponse(404, {
        code: 'NOT_FOUND',
        message: 'Usuario no encontrado.',
      });
    }

    setSessionCookie(cookies, user.id);

    return jsonResponse<{ user: UserSummary }>({
      data: {
        user: toUserSummary(user),
      },
    });
  } catch {
    return errorResponse(500, {
      code: 'INTERNAL_ERROR',
      message: 'No se pudo iniciar la sesión.',
    });
  }
};

export const DELETE: APIRoute = async ({ cookies }) => {
  try {
    clearSessionCookie(cookies);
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
