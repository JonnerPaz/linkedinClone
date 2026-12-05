import type { APIRoute } from 'astro';
import { getRepository } from '../../../lib/server';
import {
  errorResponse,
  isJsonObject,
  jsonResponse,
  mapDomainError,
  readJsonBody,
} from '../../../lib/server/http';
import {
  hasFieldErrors,
  validateProfileInput,
} from '../../../lib/shared/validation';
import type { ProfileUpdateInput } from '../../../lib/types';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const id = params.id?.trim();
  if (!id) {
    return errorResponse(404, 'NOT_FOUND', 'Perfil no encontrado.');
  }

  try {
    const user = await getRepository().getUser(id);
    if (!user) {
      return errorResponse(404, 'NOT_FOUND', 'Perfil no encontrado.');
    }

    return jsonResponse({ data: user });
  } catch (error) {
    return mapDomainError(error);
  }
};

/** Asegura que las listas contengan objetos para que la validación no falle. */
function toProfileInput(payload: Record<string, unknown>): ProfileUpdateInput {
  const list = (value: unknown) =>
    Array.isArray(value)
      ? value.map((item) => (isJsonObject(item) ? item : {}))
      : value;

  return {
    ...payload,
    experience: list(payload.experience),
    education: list(payload.education),
  } as unknown as ProfileUpdateInput;
}

export const PATCH: APIRoute = async ({ params, locals, request }) => {
  const activeUser = locals.user;
  if (!activeUser) {
    return errorResponse(
      401,
      'UNAUTHORIZED',
      'Necesitas iniciar sesión para editar tu perfil.'
    );
  }

  try {
    const repository = getRepository();
    const id = params.id?.trim();
    const target = id ? await repository.getUser(id) : null;
    if (!target) {
      return errorResponse(404, 'NOT_FOUND', 'Perfil no encontrado.');
    }

    if (target.id !== activeUser.id) {
      return errorResponse(
        403,
        'FORBIDDEN',
        'Solo puedes editar tu propio perfil.'
      );
    }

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

    const input = toProfileInput(body.value);
    const fieldErrors = validateProfileInput(input);
    if (hasFieldErrors(fieldErrors)) {
      return errorResponse(
        422,
        'VALIDATION_ERROR',
        'Revisa los campos marcados.',
        fieldErrors
      );
    }

    const updated = await repository.updateProfile(target.id, input);
    return jsonResponse({ data: updated });
  } catch (error) {
    return mapDomainError(error);
  }
};
