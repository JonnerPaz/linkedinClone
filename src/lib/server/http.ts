import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from './errors';
import type { ApiErrorBody, ApiErrorCode } from '../types';

export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function jsonResponse<T>(
  body: { data: T } | ApiErrorBody,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

export function errorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
  fieldErrors?: Record<string, string>
): Response {
  const error: ApiErrorBody['error'] = { code, message };
  if (fieldErrors) {
    error.fieldErrors = fieldErrors;
  }

  return jsonResponse<never>({ error }, status);
}

export async function readJsonBody(
  request: Request
): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  try {
    return { ok: true, value: await request.json() };
  } catch {
    return {
      ok: false,
      response: errorResponse(
        422,
        'VALIDATION_ERROR',
        'Revisa los campos marcados.',
        { form: 'El cuerpo de la solicitud no es un JSON válido.' }
      ),
    };
  }
}

export function mapDomainError(error: unknown): Response {
  if (error instanceof ValidationError) {
    return errorResponse(
      422,
      'VALIDATION_ERROR',
      'Revisa los campos marcados.',
      error.fieldErrors
    );
  }

  if (error instanceof NotFoundError) {
    return errorResponse(404, 'NOT_FOUND', error.message);
  }

  if (error instanceof ForbiddenError) {
    return errorResponse(403, error.code, error.message);
  }

  if (error instanceof ConflictError) {
    return errorResponse(409, error.code, error.message);
  }

  console.error('[api] Error inesperado:', error);

  return errorResponse(
    500,
    'INTERNAL_ERROR',
    'Ocurrió un error inesperado. Intenta nuevamente.'
  );
}
