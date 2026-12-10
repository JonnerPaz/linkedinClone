// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/preact';
import UserMenu from '../../src/components/islands/UserMenu';
import type { UserSummary } from '../../src/lib/types';

const user: UserSummary = {
  id: 'user-ana',
  name: 'Ana Torres',
  headline: 'Desarrolladora Frontend Senior',
  photoUrl: null,
};

describe('UserMenu', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let assignSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    assignSpy = vi
      .spyOn(window.location, 'assign')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('muestra login y registro cuando no hay usuario', () => {
    render(<UserMenu user={null} />);

    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Crear cuenta' })).toBeTruthy();
    expect(screen.queryByText('Cerrar sesión')).toBeNull();
  });

  it('muestra las acciones de la cuenta cuando hay usuario', () => {
    render(<UserMenu user={user} />);

    expect(screen.getAllByText('Ana Torres').length).toBeGreaterThan(0);
    expect(screen.getByText('Abrir menú de cuenta')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mi espacio' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver mi perfil' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Editar perfil' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
  });

  it('cierra sesión y redirige a /login', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    render(<UserMenu user={user} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/session', {
        method: 'DELETE',
      });
    });
    await waitFor(() => {
      expect(assignSpy).toHaveBeenCalledWith('/login');
    });
  });

  it('muestra un error si no se puede cerrar la sesión', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: {} }), { status: 500 })
    );

    render(<UserMenu user={user} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(
      await screen.findByText(
        'No se pudo cerrar la sesión. Intenta nuevamente.'
      )
    ).toBeTruthy();
    expect(assignSpy).not.toHaveBeenCalled();
  });
});
