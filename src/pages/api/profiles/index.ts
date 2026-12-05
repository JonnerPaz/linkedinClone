import type { APIRoute } from 'astro';
import { getRepository } from '../../../lib/server';
import { jsonResponse, mapDomainError } from '../../../lib/server/http';

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const users = await getRepository().listUsers();
    return jsonResponse({ data: users });
  } catch (error) {
    return mapDomainError(error);
  }
};
