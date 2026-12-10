// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/preact';
import LoginForm from '../../src/components/islands/LoginForm';

function mockFetchResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('LoginForm', () => {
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

  it('muestra errores de validación sin llamar a la API', async () => {
    render(<LoginForm />);

    fireEvent.submit(screen.getByRole('form'));

    expect(await screen.findByText('Ingresa tu email.')).toBeTruthy();
    expect(screen.getByText('Ingresa tu contraseña.')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('envía las credenciales y redirige al destino indicado', async () => {
    fetchMock.mockResolvedValue(
      mockFetchResponse({
        data: {
          user: {
            id: 'user-ana',
            name: 'Ana Torres',
            headline: 'Frontend',
            photoUrl: null,
          },
        },
      })
    );

    render(<LoginForm next="/ofertas" />);

    fireEvent.input(screen.getByLabelText(/^Email/), {
      target: { value: 'ana@conectapanas.dev' },
    });
    fireEvent.input(screen.getByLabelText(/^Contraseña/), {
      target: { value: 'Demo1234!' },
    });
    fireEvent.submit(screen.getByRole('form'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'ana@conectapanas.dev',
          password: 'Demo1234!',
        }),
      });
    });
    await waitFor(() => {
      expect(assignSpy).toHaveBeenCalledWith('/ofertas');
    });
  });

  it('muestra el error del servidor y los errores por campo', async () => {
    fetchMock.mockResolvedValue(
      mockFetchResponse(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Revisa los campos marcados.',
            fieldErrors: { email: 'Ingresa un email válido.' },
          },
        },
        422
      )
    );

    render(<LoginForm />);

    fireEvent.input(screen.getByLabelText(/^Email/), {
      target: { value: 'ana@conectapanas.dev' },
    });
    fireEvent.input(screen.getByLabelText(/^Contraseña/), {
      target: { value: 'Demo1234!' },
    });
    fireEvent.submit(screen.getByRole('form'));

    expect(await screen.findByText('Revisa los campos marcados.')).toBeTruthy();
    expect(screen.getByText('Ingresa un email válido.')).toBeTruthy();
    expect(assignSpy).not.toHaveBeenCalled();
  });
});
