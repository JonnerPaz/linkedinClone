// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/preact';
import RegisterForm from '../../src/components/islands/RegisterForm';

function mockFetchResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('RegisterForm', () => {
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

  function fillForm(overrides?: { confirm?: string }) {
    fireEvent.input(screen.getByLabelText(/Nombre completo/), {
      target: { value: 'Nueva Persona' },
    });
    fireEvent.input(screen.getByLabelText(/^Email/), {
      target: { value: 'nueva@conectapanas.dev' },
    });
    fireEvent.input(screen.getByLabelText(/^Contraseña/), {
      target: { value: 'Segura123!' },
    });
    fireEvent.input(screen.getByLabelText(/Confirmar contraseña/), {
      target: { value: overrides?.confirm ?? 'Segura123!' },
    });
  }

  it('muestra un error cuando las contraseñas no coinciden', async () => {
    render(<RegisterForm />);

    fillForm({ confirm: 'OtraClave123!' });
    fireEvent.submit(screen.getByRole('form'));

    expect(
      await screen.findByText('Las contraseñas no coinciden.')
    ).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('crea la cuenta y redirige a la app', async () => {
    fetchMock.mockResolvedValue(
      mockFetchResponse(
        {
          data: {
            user: {
              id: 'user-nueva',
              name: 'Nueva Persona',
              headline: 'Miembro de ConectaPanas',
              photoUrl: null,
            },
          },
        },
        201
      )
    );

    render(<RegisterForm next="/app" />);

    fillForm();
    fireEvent.submit(screen.getByRole('form'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/register',
        expect.objectContaining({ method: 'POST' })
      );
    });
    await waitFor(() => {
      expect(assignSpy).toHaveBeenCalledWith('/app');
    });
  });

  it('muestra el error de email duplicado', async () => {
    fetchMock.mockResolvedValue(
      mockFetchResponse(
        {
          error: {
            code: 'EMAIL_TAKEN',
            message: 'Ya existe una cuenta con este email.',
            fieldErrors: { email: 'Este email ya está registrado.' },
          },
        },
        409
      )
    );

    render(<RegisterForm />);

    fillForm();
    fireEvent.submit(screen.getByRole('form'));

    expect(
      await screen.findByText('Ya existe una cuenta con este email.')
    ).toBeTruthy();
    expect(screen.getByText('Este email ya está registrado.')).toBeTruthy();
    expect(assignSpy).not.toHaveBeenCalled();
  });
});
