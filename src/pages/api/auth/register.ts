import type { APIRoute } from 'astro';
import { getRepository } from '../../../lib/server';
import { ConflictError } from '../../../lib/server/errors';
import {
  errorResponse,
  isJsonObject,
  jsonResponse,
  mapDomainError,
  readJsonBody,
} from '../../../lib/server/http';
import { hashPassword } from '../../../lib/server/password';
import { createSession } from '../../../lib/server/session';
import {
  normalizeEmail,
  validateRegisterInput,
} from '../../../lib/shared/authValidation';
import { toUserSummary } from '../../../lib/shared/session';
import {
  hasFieldErrors,
  normalizeString,
} from '../../../lib/shared/validation';
import type { RegisterInput, UserSummary } from '../../../lib/types';

export const prerender = false;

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
  const errors = validateRegisterInput(payload);
  if (hasFieldErrors(errors)) {
    return errorResponse(
      422,
      'VALIDATION_ERROR',
      'Revisa los campos marcados.',
      errors
    );
  }

  const input: RegisterInput = {
    name: normalizeString(payload.name as string),
    email: normalizeEmail(payload.email as string),
    password: payload.password as string,
  };

  try {
    const repository = getRepository();
    const existing = await repository.findCredentialByEmail(input.email);
    if (existing) {
      return errorResponse(
        409,
        'EMAIL_TAKEN',
        'Ya existe una cuenta con este email.',
        { email: 'Este email ya está registrado.' }
      );
    }

    const passwordHash = await hashPassword(input.password);
    const user = await repository.createUserWithCredential(input, passwordHash);

    await createSession(cookies, user.id, repository);

    return jsonResponse<{ user: UserSummary }>(
      { data: { user: toUserSummary(user) } },
      201
    );
  } catch (error) {
    if (error instanceof ConflictError && error.code === 'EMAIL_TAKEN') {
      return errorResponse(409, 'EMAIL_TAKEN', error.message, {
        email: 'Este email ya está registrado.',
      });
    }

    return mapDomainError(error);
  }
};
