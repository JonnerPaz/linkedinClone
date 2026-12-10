import type { APIRoute } from 'astro';
import { getRepository } from '../../../lib/server';
import {
  errorResponse,
  isJsonObject,
  jsonResponse,
  readJsonBody,
} from '../../../lib/server/http';
import { verifyPassword } from '../../../lib/server/password';
import { createSession } from '../../../lib/server/session';
import {
  normalizeEmail,
  validateLoginInput,
} from '../../../lib/shared/authValidation';
import { toUserSummary } from '../../../lib/shared/session';
import { hasFieldErrors } from '../../../lib/shared/validation';
import type { UserSummary } from '../../../lib/types';

export const prerender = false;

const INVALID_CREDENTIALS_MESSAGE = 'Email o contraseña incorrectos.';

export const POST: APIRoute = async ({ cookies, request }) => {
  const body = await readJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  if (!isJsonObject(body.value)) {
    return errorResponse(
      422,
      'VALIDATION_ERROR',
      'Revisa los campos marcados.',
      { form: 'El cuerpo de la solicitud no es válido.' }
    );
  }

  const payload = body.value;
  const errors = validateLoginInput(payload);
  if (hasFieldErrors(errors)) {
    return errorResponse(
      422,
      'VALIDATION_ERROR',
      'Revisa los campos marcados.',
      errors
    );
  }

  const email = normalizeEmail(payload.email as string);
  const password = payload.password as string;

  try {
    const repository = getRepository();
    const credential = await repository.findCredentialByEmail(email);

    if (!credential) {
      return errorResponse(401, 'UNAUTHORIZED', INVALID_CREDENTIALS_MESSAGE);
    }

    const passwordMatches = await verifyPassword(
      password,
      credential.passwordHash
    );
    if (!passwordMatches) {
      return errorResponse(401, 'UNAUTHORIZED', INVALID_CREDENTIALS_MESSAGE);
    }

    const user = await repository.getUser(credential.userId);
    if (!user) {
      return errorResponse(401, 'UNAUTHORIZED', INVALID_CREDENTIALS_MESSAGE);
    }

    await createSession(cookies, user.id, repository);

    return jsonResponse<{ user: UserSummary }>({
      data: { user: toUserSummary(user) },
    });
  } catch (error) {
    console.error('[api/auth/login] Error inesperado:', error);
    return errorResponse(
      500,
      'INTERNAL_ERROR',
      'No se pudo iniciar la sesión.'
    );
  }
};
