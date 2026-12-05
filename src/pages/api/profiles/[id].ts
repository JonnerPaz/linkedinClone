import type { APIRoute } from 'astro';
import { getRepository } from '../../../lib/server';
import {
  errorResponse,
  jsonResponse,
  mapDomainError,
} from '../../../lib/server/http';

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
