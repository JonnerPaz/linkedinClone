// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/preact';
import SessionSwitcher from '../../src/components/islands/SessionSwitcher';
import type { UserSummary } from '../../src/lib/types';

const userAna: UserSummary = {
  id: 'user-ana',
  name: 'Ana Torres',
  headline: 'Desarrolladora Frontend Senior · TypeScript & Astro',
  photoUrl: null,
};

const userLuis: UserSummary = {
  id: 'user-luis',
  name: 'Luis Mendoza',
  headline: 'Ingeniero Fullstack · Node.js, SQL y UI',
  photoUrl: null,
};

const userMaria: UserSummary = {
  id: 'user-maria',
  name: 'María Fernández',
  headline: 'Tech Lead & Hiring Manager en Solaris Tech',
  photoUrl: null,
};

const demoUsers: UserSummary[] = [userAna, userLuis, userMaria];

function mockFetchResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('SessionSwitcher', () => {
  let reloadSpy: ReturnType<typeof vi.spyOn>;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    reloadSpy = vi
      .spyOn(window.location, 'reload')
      .mockImplementation(() => {});
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renderiza estado inicial sin sesión activa', () => {
    render(<SessionSwitcher users={demoUsers} initialUser={null} />);

    expect(screen.getByText('Sin sesión activa')).toBeTruthy();

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    expect(select.value).toBe('');

    expect(
      screen.getByRole('option', { name: 'Elegir usuario demo…' })
    ).toBeTruthy();
    for (const user of demoUsers) {
      expect(screen.getByRole('option', { name: user.name })).toBeTruthy();
    }

    expect(screen.queryByRole('button', { name: /cerrar sesión/i })).toBeNull();
  });

  it('renderiza estado inicial autenticado con el usuario activo y botón para cerrar sesión', () => {
    render(<SessionSwitcher users={demoUsers} initialUser={userAna} />);

    expect(screen.getByText(/Sesión activa: Ana Torres/)).toBeTruthy();

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    expect(select.value).toBe('user-ana');

    const logoutButton = screen.getByRole('button', {
      name: 'Cerrar sesión',
    }) as HTMLButtonElement;
    expect(logoutButton.type).toBe('button');
    expect(logoutButton.disabled).toBe(false);
  });

  it('cambia de usuario enviando POST /api/session y recarga la página por defecto', async () => {
    const onSessionChange = vi.fn();
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse({ data: { user: userLuis } }, 200)
    );

    render(
      <SessionSwitcher
        users={demoUsers}
        initialUser={null}
        onSessionChange={onSessionChange}
      />
    );

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByText(/Sesión activa: Luis Mendoza/)).toBeTruthy();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ userId: 'user-luis' }),
    });
    expect(select.value).toBe('user-luis');
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
    expect(onSessionChange).toHaveBeenCalledTimes(1);
    expect(onSessionChange).toHaveBeenCalledWith(userLuis);
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('cambia desde un usuario activo a otro y limpia alertas previas', async () => {
    const onSessionChange = vi.fn();
    fetchMock
      .mockResolvedValueOnce(
        mockFetchResponse(
          { error: { code: 'NOT_FOUND', message: 'Usuario no encontrado.' } },
          404
        )
      )
      .mockResolvedValueOnce(
        mockFetchResponse({ data: { user: userLuis } }, 200)
      );

    render(
      <SessionSwitcher
        users={demoUsers}
        initialUser={userAna}
        onSessionChange={onSessionChange}
      />
    );

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'user-maria' } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'Usuario no encontrado.'
      );
    });

    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByText(/Sesión activa: Luis Mendoza/)).toBeTruthy();
    });

    expect(screen.queryByRole('alert')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onSessionChange).toHaveBeenCalledWith(userLuis);
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('no realiza peticiones al seleccionar el mismo usuario activo o el placeholder vacío', () => {
    const { rerender } = render(
      <SessionSwitcher users={demoUsers} initialUser={userAna} />
    );

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'user-ana' } });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(reloadSpy).not.toHaveBeenCalled();

    rerender(<SessionSwitcher users={demoUsers} initialUser={null} />);
    fireEvent.change(select, { target: { value: '' } });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('cierra sesión enviando DELETE /api/session y actualiza el estado', async () => {
    const onSessionChange = vi.fn();
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse({ data: { ok: true } }, 200)
    );

    render(
      <SessionSwitcher
        users={demoUsers}
        initialUser={userAna}
        onSessionChange={onSessionChange}
      />
    );

    const logoutButton = screen.getByRole('button', { name: 'Cerrar sesión' });
    fireEvent.click(logoutButton);

    await waitFor(() => {
      expect(screen.getByText('Sin sesión activa')).toBeTruthy();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/session', {
      method: 'DELETE',
    });

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    expect(select.value).toBe('');
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
    expect(onSessionChange).toHaveBeenCalledWith(null);
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('no recarga la página cuando reloadOnChange es false', async () => {
    const onSessionChange = vi.fn();
    fetchMock
      .mockResolvedValueOnce(
        mockFetchResponse({ data: { user: userLuis } }, 200)
      )
      .mockResolvedValueOnce(mockFetchResponse({ data: { ok: true } }, 200));

    render(
      <SessionSwitcher
        users={demoUsers}
        initialUser={null}
        onSessionChange={onSessionChange}
        reloadOnChange={false}
      />
    );

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByText(/Sesión activa: Luis Mendoza/)).toBeTruthy();
    });

    const logoutButton = screen.getByRole('button', { name: 'Cerrar sesión' });
    fireEvent.click(logoutButton);

    await waitFor(() => {
      expect(screen.getByText('Sin sesión activa')).toBeTruthy();
    });

    expect(onSessionChange).toHaveBeenNthCalledWith(1, userLuis);
    expect(onSessionChange).toHaveBeenNthCalledWith(2, null);
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('muestra estado de carga, aria-busy, deshabilita controles y bloquea cambios concurrentes', async () => {
    const deferred = createDeferred<Response>();
    fetchMock.mockReturnValueOnce(deferred.promise);

    render(
      <SessionSwitcher
        users={demoUsers}
        initialUser={userAna}
        reloadOnChange={false}
      />
    );

    const region = screen.getByRole('region', { name: 'Selector de sesión' });
    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    const logoutButton = screen.getByRole('button', {
      name: 'Cerrar sesión',
    }) as HTMLButtonElement;

    expect(region.getAttribute('aria-busy')).toBe('false');

    fireEvent.change(select, { target: { value: 'user-luis' } });
    fireEvent.change(select, { target: { value: 'user-maria' } });
    fireEvent.click(logoutButton);

    await waitFor(() => {
      expect(region.getAttribute('aria-busy')).toBe('true');
    });

    expect(select.disabled).toBe(true);
    expect(logoutButton.disabled).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('Cambiando sesión…');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    deferred.resolve(mockFetchResponse({ data: { user: userLuis } }, 200));

    await waitFor(() => {
      expect(region.getAttribute('aria-busy')).toBe('false');
    });

    expect(select.disabled).toBe(false);
    expect(logoutButton.disabled).toBe(false);
    expect(screen.getByText(/Sesión activa: Luis Mendoza/)).toBeTruthy();
  });

  it('revierte la selección y muestra error ante respuesta 404 NOT_FOUND', async () => {
    const onSessionChange = vi.fn();
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse(
        { error: { code: 'NOT_FOUND', message: 'Usuario no encontrado.' } },
        404
      )
    );

    render(
      <SessionSwitcher
        users={demoUsers}
        initialUser={userAna}
        onSessionChange={onSessionChange}
      />
    );

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'Usuario no encontrado.'
      );
    });

    expect(select.value).toBe('user-ana');
    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/Sesión activa: Ana Torres/)).toBeTruthy();
    expect(onSessionChange).not.toHaveBeenCalled();
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('revierte la selección y muestra el error de campo ante respuesta 422 VALIDATION_ERROR', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Revisá los campos marcados.',
            fieldErrors: { userId: 'Seleccioná un usuario válido.' },
          },
        },
        422
      )
    );

    render(<SessionSwitcher users={demoUsers} initialUser={null} />);

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'Seleccioná un usuario válido.'
      );
    });

    expect(select.value).toBe('');
    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Sin sesión activa')).toBeTruthy();
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('maneja errores 500 con cuerpo JSON y cuerpo no-JSON sin fallar', async () => {
    fetchMock
      .mockResolvedValueOnce(
        mockFetchResponse(
          {
            error: {
              code: 'INTERNAL_ERROR',
              message: 'No se pudo iniciar la sesión.',
            },
          },
          500
        )
      )
      .mockResolvedValueOnce(
        new Response('Internal Server Error', {
          status: 500,
          headers: { 'Content-Type': 'text/plain' },
        })
      );

    render(<SessionSwitcher users={demoUsers} initialUser={userAna} />);

    const region = screen.getByRole('region', { name: 'Selector de sesión' });
    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;

    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'No se pudo iniciar la sesión.'
      );
    });
    expect(select.value).toBe('user-ana');
    expect(region.getAttribute('aria-busy')).toBe('false');

    fireEvent.change(select, { target: { value: 'user-maria' } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'No se pudo cambiar la sesión. Intentá nuevamente.'
      );
    });
    expect(select.value).toBe('user-ana');
    expect(select.disabled).toBe(false);
    expect(region.getAttribute('aria-busy')).toBe('false');
  });

  it('revierte la selección y muestra error ante fallo de red en fetch', async () => {
    fetchMock.mockRejectedValueOnce(new Error('Network error'));

    render(<SessionSwitcher users={demoUsers} initialUser={userAna} />);

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'No se pudo conectar con el servidor. Verificá tu conexión e intentá nuevamente.'
      );
    });

    expect(select.value).toBe('user-ana');
    expect(select.disabled).toBe(false);
    expect(screen.getByText(/Sesión activa: Ana Torres/)).toBeTruthy();
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('preserva la sesión activa y muestra error cuando falla DELETE /api/session', async () => {
    const onSessionChange = vi.fn();
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse(
        {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'No se pudo cerrar la sesión en el servidor.',
          },
        },
        500
      )
    );

    render(
      <SessionSwitcher
        users={demoUsers}
        initialUser={userAna}
        onSessionChange={onSessionChange}
      />
    );

    const logoutButton = screen.getByRole('button', { name: 'Cerrar sesión' });
    fireEvent.click(logoutButton);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'No se pudo cerrar la sesión en el servidor.'
      );
    });

    expect(screen.getByText(/Sesión activa: Ana Torres/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
    expect(onSessionChange).not.toHaveBeenCalled();
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('muestra mensaje vacío cuando no hay usuarios demo disponibles', () => {
    render(<SessionSwitcher users={[]} initialUser={null} />);

    expect(screen.getByText('No hay usuarios demo disponibles')).toBeTruthy();
    expect(screen.getByText('Sin sesión activa')).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('cumple roles semánticos, etiquetas accesibles y enlaces aria-describedby', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse({ data: { unexpected: true } }, 200)
    );

    render(<SessionSwitcher users={demoUsers} initialUser={userAna} />);

    const region = screen.getByRole('region', { name: 'Selector de sesión' });
    expect(region.getAttribute('aria-busy')).toBe('false');

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    expect(select.tagName).toBe('SELECT');
    expect(select.getAttribute('aria-invalid')).toBeNull();

    const statusBadge = screen.getByText(/Sesión activa: Ana Torres/);
    expect(select.getAttribute('aria-describedby')).toBe(statusBadge.id);

    const logoutButton = screen.getByRole('button', {
      name: 'Cerrar sesión',
    }) as HTMLButtonElement;
    expect(logoutButton.type).toBe('button');

    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'La respuesta del servidor no es válida.'
      );
    });

    const alert = screen.getByRole('alert');
    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(select.getAttribute('aria-describedby')).toBe(alert.id);
    expect(select.value).toBe('user-ana');
  });

  it('sincroniza el selector cuando initialUser no pertenece a users y permite elegir el primer usuario', async () => {
    const onSessionChange = vi.fn();
    fetchMock
      .mockResolvedValueOnce(
        mockFetchResponse(
          { error: { code: 'NOT_FOUND', message: 'Usuario no encontrado.' } },
          404
        )
      )
      .mockResolvedValueOnce(
        mockFetchResponse({ data: { user: userLuis } }, 200)
      );

    render(
      <SessionSwitcher
        users={[userLuis, userMaria]}
        initialUser={userAna}
        onSessionChange={onSessionChange}
        reloadOnChange={false}
      />
    );

    expect(screen.getByText(/Sesión activa: Ana Torres/)).toBeTruthy();

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    expect(select.value).toBe('user-ana');
    expect(select.selectedOptions[0]?.textContent).toBe('Ana Torres');
    expect(screen.getByRole('option', { name: 'Ana Torres' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Luis Mendoza' })).toBeTruthy();
    expect(
      screen.getByRole('option', { name: 'María Fernández' })
    ).toBeTruthy();

    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'Usuario no encontrado.'
      );
    });
    expect(select.value).toBe('user-ana');
    expect(onSessionChange).not.toHaveBeenCalled();

    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByText(/Sesión activa: Luis Mendoza/)).toBeTruthy();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith('/api/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ userId: 'user-luis' }),
    });
    expect(select.value).toBe('user-luis');
    expect(screen.queryByRole('option', { name: 'Ana Torres' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(onSessionChange).toHaveBeenCalledTimes(1);
    expect(onSessionChange).toHaveBeenCalledWith(userLuis);
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('limpia errores previos y aria-invalid al actualizar la prop initialUser', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse(
        { error: { code: 'NOT_FOUND', message: 'Usuario no encontrado.' } },
        404
      )
    );

    const { rerender } = render(
      <SessionSwitcher users={demoUsers} initialUser={userAna} />
    );

    const select = screen.getByLabelText('Usuario activo') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'user-luis' } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'Usuario no encontrado.'
      );
    });
    expect(select.getAttribute('aria-invalid')).toBe('true');

    rerender(<SessionSwitcher users={demoUsers} initialUser={userLuis} />);

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(select.getAttribute('aria-invalid')).toBeNull();
    expect(select.value).toBe('user-luis');
    expect(screen.getByText(/Sesión activa: Luis Mendoza/)).toBeTruthy();
  });
});
