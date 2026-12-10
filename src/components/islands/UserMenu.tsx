import { useState } from 'preact/hooks';
import { getPastelAccent } from '../../lib/shared/pastelAccent';
import type { UserSummary } from '../../lib/types';

export interface UserMenuProps {
  user: UserSummary | null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function UserMenu({ user }: UserMenuProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!user) {
    return (
      <div class="flex flex-wrap items-center gap-2">
        <a href="/login" class="btn btn-secondary min-h-9 px-3 py-1.5 text-xs">
          Iniciar sesión
        </a>
        <a href="/registro" class="btn btn-primary min-h-9 px-3 py-1.5 text-xs">
          Crear cuenta
        </a>
      </div>
    );
  }

  const accent = getPastelAccent(user.id);

  async function handleLogout(): Promise<void> {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/session', { method: 'DELETE' });
      if (!response.ok) {
        setErrorMessage('No se pudo cerrar la sesión. Intenta nuevamente.');
        return;
      }

      window.location.assign('/login');
    } catch {
      setErrorMessage(
        'No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.'
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div class="relative">
      <details class="group">
        <summary class="flex cursor-pointer list-none items-center gap-2 rounded-full border border-border-subtle bg-surface-card px-2 py-1.5 text-sm transition-colors hover:bg-surface-muted">
          <span
            aria-hidden="true"
            class={`inline-flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold ${accent.avatar}`}
          >
            {getInitials(user.name)}
          </span>
          <span class="hidden max-w-36 truncate font-semibold text-ink-primary sm:inline">
            {user.name}
          </span>
          <span aria-hidden="true" class="text-xs text-ink-muted">
            ▾
          </span>
          <span class="sr-only">Abrir menú de cuenta</span>
        </summary>

        <div class="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-border-subtle bg-surface-card shadow-lg">
          <div class="border-b border-border-subtle px-4 py-3">
            <p class="truncate text-sm font-semibold text-ink-primary">
              {user.name}
            </p>
            <p class="truncate text-xs text-ink-secondary">{user.headline}</p>
          </div>

          <nav aria-label="Cuenta" class="flex flex-col py-1">
            <a
              href="/app"
              class="px-4 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink-primary"
            >
              Mi espacio
            </a>
            <a
              href={`/perfiles/${user.id}`}
              class="px-4 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink-primary"
            >
              Ver mi perfil
            </a>
            <a
              href="/perfiles/editar"
              class="px-4 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink-primary"
            >
              Editar perfil
            </a>
          </nav>

          <div class="border-t border-border-subtle p-2">
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              class="btn btn-secondary min-h-9 w-full px-3 py-1.5 text-xs"
            >
              {isLoggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
            </button>
          </div>
        </div>
      </details>

      {errorMessage && (
        <p
          role="alert"
          class="absolute right-0 z-50 mt-1 w-64 rounded-md border border-danger-200 bg-danger-50 px-2.5 py-1.5 text-xs font-medium text-danger-700"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}

export default UserMenu;
