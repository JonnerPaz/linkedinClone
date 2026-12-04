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
  validateOfferInput,
} from '../../../lib/shared/validation';
import type { OfferInput } from '../../../lib/types';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  try {
    const offer = await getRepository().getOffer(params.id ?? '');
    if (!offer) {
      return errorResponse(404, 'NOT_FOUND', 'Oferta no encontrada.');
    }

    return jsonResponse({ data: offer });
  } catch (error) {
    return mapDomainError(error);
  }
};

export const PATCH: APIRoute = async ({ params, locals, request }) => {
  const user = locals.user;
  if (!user) {
    return errorResponse(
      401,
      'UNAUTHORIZED',
      'Necesitas iniciar sesión para editar una oferta.'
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

  const payload = body.value as unknown as OfferInput;
  const errors = validateOfferInput(payload);
  if (hasFieldErrors(errors)) {
    return errorResponse(
      422,
      'VALIDATION_ERROR',
      'Revisa los campos marcados.',
      errors
    );
  }

  try {
    const offer = await getRepository().updateOffer(
      params.id ?? '',
      user.id,
      payload
    );
    return jsonResponse({ data: offer });
  } catch (error) {
    return mapDomainError(error);
  }
};

export const DELETE: APIRoute = async ({ params, locals }) => {
  const user = locals.user;
  if (!user) {
    return errorResponse(
      401,
      'UNAUTHORIZED',
      'Necesitas iniciar sesión para retirar una oferta.'
    );
  }

  try {
    const offer = await getRepository().withdrawOffer(params.id ?? '', user.id);
    return jsonResponse({ data: offer });
  } catch (error) {
    return mapDomainError(error);
  }
};
