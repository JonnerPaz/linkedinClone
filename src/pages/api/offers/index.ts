import type { APIRoute } from 'astro';
import { getRepository } from '../../../lib/server';
import {
  errorResponse,
  isJsonObject,
  jsonResponse,
  mapDomainError,
  readJsonBody,
} from '../../../lib/server/http';
import { parseOfferFilters } from '../../../lib/shared/offerFilters';
import {
  hasFieldErrors,
  validateOfferInput,
} from '../../../lib/shared/validation';
import type { OfferInput } from '../../../lib/types';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  try {
    const filters = parseOfferFilters(url.searchParams);
    const offers = await getRepository().listOffers(filters);
    return jsonResponse({ data: offers });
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
      'Necesitas iniciar sesión para publicar una oferta.'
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
    const offer = await getRepository().createOffer(user.id, payload);
    return jsonResponse({ data: offer }, 201);
  } catch (error) {
    return mapDomainError(error);
  }
};
