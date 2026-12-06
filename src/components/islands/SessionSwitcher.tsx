import type { TargetedEvent } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { ApiErrorBody, ApiResponse, UserSummary } from '../../lib/types';

export interface SessionSwitcherProps {
  users: UserSummary[];
  initialUser: UserSummary | null;
  onSessionChange?: (user: UserSummary | null) => void;
  reloadOnChange?: boolean;
  class?: string;
}

const SWITCH_ERROR_FALLBACK =
  'No se pudo cambiar la sesión. Intentá nuevamente.';
const LOGOUT_ERROR_FALLBACK =
  'No se pudo cerrar la sesión. Intentá nuevamente.';
const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Verificá tu conexión e intentá nuevamente.';
const INVALID_RESPONSE_MESSAGE = 'La respuesta del servidor no es válida.';

async function parseJsonSafely(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) {
    return fallback;
  }

  const error = (payload as Partial<ApiErrorBody>).error;
  if (!error || typeof error !== 'object') {
    return fallback;
  }

  const fieldError = error.fieldErrors?.userId;
  if (isNonEmptyString(fieldError)) {
    return fieldError.trim();
  }

  if (isNonEmptyString(error.message)) {
    return error.message.trim();
  }

  return fallback;
}

function isValidUserSummary(value: unknown): value is UserSummary {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    isNonEmptyString(candidate.id) &&
    isNonEmptyString(candidate.name) &&
    typeof candidate.headline === 'string' &&
    (candidate.photoUrl === null || typeof candidate.photoUrl === 'string')
  );
}

function isValidSessionPostPayload(
  payload: unknown
): payload is Extract<ApiResponse<{ user: UserSummary }>, { data: unknown }> {
  if (!payload || typeof payload !== 'object' || !('data' in payload)) {
    return false;
  }

  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== 'object' || !('user' in data)) {
    return false;
  }

  return isValidUserSummary((data as { user?: unknown }).user);
}

function isValidSessionDeletePayload(
  payload: unknown
): payload is Extract<ApiResponse<{ ok: boolean }>, { data: unknown }> {
  if (!payload || typeof payload !== 'object' || !('data' in payload)) {
    return false;
  }

  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== 'object' || !('ok' in data)) {
    return false;
  }

  return (data as { ok?: unknown }).ok === true;
}

export function SessionSwitcher({
  users,
  initialUser,
  onSessionChange,
  reloadOnChange = true,
  class: className = '',
}: SessionSwitcherProps) {
  const baseId = useId();
  const selectId = `${baseId}-select`;
  const errorId = `${baseId}-error`;
  const statusId = `${baseId}-status`;

  const inFlightRef = useRef(false);
  const [activeUser, setActiveUser] = useState<UserSummary | null>(initialUser);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    'switch' | 'logout' | null
  >(null);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setActiveUser(initialUser);
    setPendingUserId(null);
    setErrorMessage(null);
  }, [initialUser]);

  const selectedValue = pendingUserId ?? activeUser?.id ?? '';
  const hasActiveUserInList =
    activeUser !== null && users.some((user) => user.id === activeUser.id);

  async function handleSelectChange(
    event: TargetedEvent<HTMLSelectElement>
  ): Promise<void> {
    const nextUserId = event.currentTarget.value;

    if (inFlightRef.current) {
      event.currentTarget.value = selectedValue;
      return;
    }

    if (!nextUserId || nextUserId === activeUser?.id) {
      return;
    }

    inFlightRef.current = true;
    setIsLoading(true);
    setPendingAction('switch');
    setPendingUserId(nextUserId);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId: nextUserId }),
      });

      const payload = await parseJsonSafely(response);

      if (!response.ok) {
        setPendingUserId(null);
        setErrorMessage(extractErrorMessage(payload, SWITCH_ERROR_FALLBACK));
        return;
      }

      if (!isValidSessionPostPayload(payload)) {
        setPendingUserId(null);
        setErrorMessage(INVALID_RESPONSE_MESSAGE);
        return;
      }

      const nextUser = payload.data.user;
      setActiveUser(nextUser);
      setPendingUserId(null);
      onSessionChange?.(nextUser);

      if (reloadOnChange) {
        window.location.reload();
      }
    } catch {
      setPendingUserId(null);
      setErrorMessage(NETWORK_ERROR_MESSAGE);
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
      setPendingAction(null);
    }
  }

  async function handleLogout(): Promise<void> {
    if (inFlightRef.current || !activeUser) {
      return;
    }

    inFlightRef.current = true;
    setIsLoading(true);
    setPendingAction('logout');
    setErrorMessage(null);

    try {
      const response = await fetch('/api/session', {
        method: 'DELETE',
      });

      const payload = await parseJsonSafely(response);

      if (!response.ok) {
        setErrorMessage(extractErrorMessage(payload, LOGOUT_ERROR_FALLBACK));
        return;
      }

      if (!isValidSessionDeletePayload(payload)) {
        setErrorMessage(INVALID_RESPONSE_MESSAGE);
        return;
      }

      setActiveUser(null);
      setPendingUserId(null);
      onSessionChange?.(null);

      if (reloadOnChange) {
        window.location.reload();
      }
    } catch {
      setErrorMessage(NETWORK_ERROR_MESSAGE);
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
      setPendingAction(null);
    }
  }

  const rootClassName = ['w-full sm:w-auto', className]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      class={rootClassName}
      role="region"
      aria-label="Selector de sesión"
      aria-busy={isLoading ? 'true' : 'false'}
    >
      <div class="flex flex-col gap-2 sm:flex-row sm:flex-nowrap sm:items-center">
        {activeUser ? (
          <span
            id={statusId}
            class="max-w-full truncate rounded-full border border-pastel-lavender-border bg-pastel-lavender/70 px-3 py-1 text-xs font-semibold text-pastel-lavender-ink"
            title={activeUser.headline}
          >
            Sesión activa: {activeUser.name}
          </span>
        ) : (
          <span
            id={statusId}
            class="rounded-full border border-border-subtle bg-surface-muted px-3 py-1 text-xs font-medium text-ink-secondary"
          >
            Sin sesión activa
          </span>
        )}

        {users.length === 0 ? (
          <span class="badge badge-neutral">
            No hay usuarios demo disponibles
          </span>
        ) : (
          <>
            <label for={selectId} class="sr-only">
              Usuario activo
            </label>
            <select
              id={selectId}
              name="activeUserId"
              value={selectedValue}
              onChange={handleSelectChange}
              disabled={isLoading}
              aria-invalid={errorMessage ? 'true' : undefined}
              aria-describedby={errorMessage ? errorId : statusId}
              class="form-control min-h-9 w-full py-1.5 text-sm sm:w-48"
            >
              <option value="" disabled={activeUser !== null}>
                Elegir usuario demo…
              </option>
              {activeUser !== null && !hasActiveUserInList && (
                <option key={activeUser.id} value={activeUser.id}>
                  {activeUser.name}
                </option>
              )}
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </>
        )}

        {activeUser && (
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoading}
            class="btn btn-secondary min-h-9 w-full shrink-0 px-3 py-1.5 text-xs sm:w-auto"
          >
            Cerrar sesión
          </button>
        )}
      </div>

      {isLoading && (
        <p
          role="status"
          aria-live="polite"
          class="mt-1.5 text-xs font-medium text-ink-secondary"
        >
          {pendingAction === 'logout'
            ? 'Cerrando sesión…'
            : 'Cambiando sesión…'}
        </p>
      )}

      {errorMessage && (
        <p
          id={errorId}
          role="alert"
          class="mt-1.5 rounded-md border border-danger-200 bg-danger-50 px-2.5 py-1.5 text-xs font-medium text-danger-700"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}

export default SessionSwitcher;
