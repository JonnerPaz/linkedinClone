import type { FieldErrors } from '../shared/validation';
import type {
  ApiErrorBody,
  ApiErrorCode,
  Application,
  ApplicationInput,
} from '../types';

export type SubmitApplicationResult =
  | { ok: true; application: Application }
  | {
      ok: false;
      message: string;
      code?: ApiErrorCode;
      fieldErrors?: FieldErrors;
    };

const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.';
const DEFAULT_ERROR_MESSAGE = 'No se pudo enviar la postulación.';

async function parseJsonSafely(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function readError(payload: unknown): Partial<ApiErrorBody['error']> | null {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) {
    return null;
  }

  const error = (payload as Partial<ApiErrorBody>).error;
  return error && typeof error === 'object' ? error : null;
}

function readFieldErrors(
  error: Partial<ApiErrorBody['error']> | null
): FieldErrors | undefined {
  if (!error?.fieldErrors || typeof error.fieldErrors !== 'object') {
    return undefined;
  }

  const entries = Object.entries(error.fieldErrors).filter(
    ([, value]) => typeof value === 'string' && value.trim().length > 0
  );

  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function readApplication(payload: unknown): Application | null {
  if (!payload || typeof payload !== 'object' || !('data' in payload)) {
    return null;
  }

  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== 'object') {
    return null;
  }

  return typeof (data as { id?: unknown }).id === 'string'
    ? (data as Application)
    : null;
}

export async function submitApplication(
  input: ApplicationInput,
  fetchFn: typeof fetch = fetch
): Promise<SubmitApplicationResult> {
  let response: Response;
  try {
    response = await fetchFn('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    return { ok: false, message: NETWORK_ERROR_MESSAGE };
  }

  const payload = await parseJsonSafely(response);

  if (!response.ok) {
    const error = readError(payload);
    const message =
      typeof error?.message === 'string' && error.message.trim().length > 0
        ? error.message.trim()
        : DEFAULT_ERROR_MESSAGE;

    return {
      ok: false,
      message,
      code: error?.code,
      fieldErrors: readFieldErrors(error),
    };
  }

  const application = readApplication(payload);
  if (!application) {
    return { ok: false, message: 'La respuesta del servidor no es válida.' };
  }

  return { ok: true, application };
}
