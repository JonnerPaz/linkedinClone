import { useState } from 'preact/hooks';
import { getPastelAccent } from '../../lib/shared/pastelAccent';
import type { UserSummary } from '../../lib/types';

export interface QuickSessionPickerProps {
  users: UserSummary[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function QuickSessionPicker({ users }: QuickSessionPickerProps) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function selectUser(userId: string): Promise<void> {
    if (loadingId) return;
    setLoadingId(userId);
    setError(null);

    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });

      if (!response.ok) {
        setError('No se pudo activar el perfil. Intenta nuevamente.');
        setLoadingId(null);
        return;
      }

      window.location.reload();
    } catch {
      setError('No se pudo conectar con el servidor. Intenta nuevamente.');
      setLoadingId(null);
    }
  }

  return (
    <div>
      {error && (
        <p
          role="alert"
          class="mb-3 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-xs font-medium text-danger-700"
        >
          {error}
        </p>
      )}
      <ul class="divide-y divide-border-subtle">
        {users.map((user) => {
          const accent = getPastelAccent(user.id);
          const isBusy = loadingId === user.id;
          return (
            <li key={user.id}>
              <button
                type="button"
                disabled={loadingId !== null}
                onClick={() => selectUser(user.id)}
                class="group flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-surface-muted/60 disabled:opacity-60"
              >
                <span
                  aria-hidden="true"
                  class={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border font-display text-sm font-bold ${accent.avatar}`}
                >
                  {getInitials(user.name)}
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-semibold text-ink-primary transition-colors group-hover:text-brand-700">
                    {user.name}
                  </span>
                  <span class="block truncate text-xs text-ink-secondary">
                    {user.headline}
                  </span>
                </span>
                <span class="shrink-0 text-xs font-semibold text-brand-700">
                  {isBusy ? 'Entrando…' : 'Usar →'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default QuickSessionPicker;
