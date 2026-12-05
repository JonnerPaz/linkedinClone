import type { ApiErrorCode, ProfileUpdateInput, UserProfile } from '../types';

export const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Verificá tu conexión e intentá nuevamente.';
export const INVALID_RESPONSE_MESSAGE =
  'La respuesta del servidor no es válida. Intentá nuevamente.';
export const UPDATE_ERROR_FALLBACK =
  'No se pudo guardar el perfil. Intentá nuevamente.';

export type UpdateProfileResult =
  | { ok: true; profile: UserProfile }
  | {
      ok: false;
      status: number;
      code: ApiErrorCode | null;
      message: string;
      fieldErrors: Record<string, string>;
    };

async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isProfile(value: unknown): value is UserProfile {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    Array.isArray(value.experience) &&
    Array.isArray(value.education) &&
    Array.isArray(value.skills)
  );
}

function readFieldErrors(error: Record<string, unknown>) {
  const result: Record<string, string> = {};
  if (isObject(error.fieldErrors)) {
    for (const [key, message] of Object.entries(error.fieldErrors)) {
      if (typeof message === 'string' && message.trim() !== '') {
        result[key] = message;
      }
    }
  }
  return result;
}

export async function updateProfile(
  id: string,
  input: ProfileUpdateInput,
  fetchImpl: typeof fetch = fetch
): Promise<UpdateProfileResult> {
  let response: Response;
  try {
    response = await fetchImpl(`/api/profiles/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      code: null,
      message: NETWORK_ERROR_MESSAGE,
      fieldErrors: {},
    };
  }

  const payload = await parseJson(response);

  if (response.ok) {
    if (isObject(payload) && isProfile(payload.data)) {
      return { ok: true, profile: payload.data };
    }
    return {
      ok: false,
      status: response.status,
      code: null,
      message: INVALID_RESPONSE_MESSAGE,
      fieldErrors: {},
    };
  }

  const error =
    isObject(payload) && isObject(payload.error) ? payload.error : null;

  return {
    ok: false,
    status: response.status,
    code:
      error && typeof error.code === 'string'
        ? (error.code as ApiErrorCode)
        : null,
    message:
      error && typeof error.message === 'string' && error.message.trim() !== ''
        ? error.message.trim()
        : UPDATE_ERROR_FALLBACK,
    fieldErrors: error ? readFieldErrors(error) : {},
  };
}
