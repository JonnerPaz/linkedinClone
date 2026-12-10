import type {
  ApiErrorCode,
  LoginInput,
  RegisterInput,
  UserSummary,
} from '../types';

export const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.';
export const INVALID_RESPONSE_MESSAGE =
  'La respuesta del servidor no es válida. Intenta nuevamente.';
export const LOGIN_ERROR_FALLBACK =
  'No se pudo iniciar sesión. Intenta nuevamente.';
export const REGISTER_ERROR_FALLBACK =
  'No se pudo crear la cuenta. Intenta nuevamente.';

export type AuthResult =
  | { ok: true; user: UserSummary }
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

function isUserSummary(value: unknown): value is UserSummary {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    value.id.trim() !== '' &&
    typeof value.name === 'string' &&
    value.name.trim() !== '' &&
    typeof value.headline === 'string' &&
    (value.photoUrl === null || typeof value.photoUrl === 'string')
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

async function requestAuth(
  path: string,
  body: LoginInput | RegisterInput,
  fallbackMessage: string,
  fetchImpl: typeof fetch
): Promise<AuthResult> {
  let response: Response;
  try {
    response = await fetchImpl(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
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
    const user =
      isObject(payload) && isObject(payload.data)
        ? payload.data.user
        : undefined;
    if (isUserSummary(user)) {
      return { ok: true, user };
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
        : fallbackMessage,
    fieldErrors: error ? readFieldErrors(error) : {},
  };
}

export function login(
  input: LoginInput,
  fetchImpl: typeof fetch = fetch
): Promise<AuthResult> {
  return requestAuth('/api/auth/login', input, LOGIN_ERROR_FALLBACK, fetchImpl);
}

export function register(
  input: RegisterInput,
  fetchImpl: typeof fetch = fetch
): Promise<AuthResult> {
  return requestAuth(
    '/api/auth/register',
    input,
    REGISTER_ERROR_FALLBACK,
    fetchImpl
  );
}
