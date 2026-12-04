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
  validateApplicationInput,
} from '../../../lib/shared/validation';
import type { ApplicationInput } from '../../../lib/types';

export const prerender = false;

export const GET: APIRoute = async ({ locals }) => {
  const user = locals.user;
  if (!user) {
    return errorResponse(
      401,
      'UNAUTHORIZED',
      'Necesitas iniciar sesión para ver tus postulaciones.'
    );
  }

  try {
    const applications = await getRepository().listApplicationsByUser(user.id);
    return jsonResponse({ data: applications });
  } catch (error) {
    return mapDomainError(error);
  }
};

export const POST: APIRoute = async ({ locals, request }) => {
  const user = locals.user;
  if (!user) {
    return errorResponse(
      401,
      'UNAUTHORIZED',
      'Necesitas iniciar sesión para postularte.'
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

  const payload = body.value as unknown as ApplicationInput;
  const errors = validateApplicationInput(payload);
  if (hasFieldErrors(errors)) {
    return errorResponse(
      422,
      'VALIDATION_ERROR',
      'Revisa los campos marcados.',
      errors
    );
  }

  try {
    const application = await getRepository().createApplication(
      user.id,
      payload
    );
    return jsonResponse({ data: application }, 201);
  } catch (error) {
    return mapDomainError(error);
  }
};
