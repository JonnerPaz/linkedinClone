// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProfileEditForm from '../../src/components/profiles/ProfileEditForm';
import type { UserProfile } from '../../src/lib/types';

const profile: UserProfile = {
  id: 'user-ana',
  name: 'Ana Torres',
  headline: 'Frontend Senior',
  photoUrl: null,
  about: 'Hola',
  location: 'Buenos Aires',
  experience: [
    {
      id: 'exp-1',
      role: 'Dev',
      company: 'Nube',
      startDate: '2023-03',
      endDate: null,
    },
  ],
  education: [
    {
      id: 'edu-1',
      degree: 'Lic.',
      institution: 'UBA',
      startYear: 2016,
      endYear: 2021,
    },
  ],
  skills: ['Astro'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function type(label: string | RegExp, value: string) {
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
}

function submit() {
  fireEvent.submit(screen.getByRole('form', { name: /editar perfil/i }));
}

describe('ProfileEditForm', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('precarga los datos del perfil y etiqueta cada control', () => {
    render(<ProfileEditForm profile={profile} />);

    expect(
      (screen.getByLabelText(/Nombre completo/) as HTMLInputElement).value
    ).toBe('Ana Torres');
    expect(
      (screen.getByLabelText(/Titular profesional/) as HTMLInputElement).value
    ).toBe('Frontend Senior');
    expect((screen.getByLabelText(/Ubicación/) as HTMLInputElement).value).toBe(
      'Buenos Aires'
    );
    expect(
      (screen.getByLabelText(/Foto de perfil/) as HTMLInputElement).value
    ).toBe('');
    expect(
      (screen.getByLabelText(/Acerca de vos/) as HTMLTextAreaElement).value
    ).toBe('Hola');
    expect(
      screen.getByRole('button', { name: 'Guardar cambios' })
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Cancelar' }).getAttribute('href')
    ).toBe('/perfiles/user-ana');
  });

  it('muestra errores junto a los campos y no llama a la API si hay datos inválidos', () => {
    render(<ProfileEditForm profile={profile} />);

    type(/Nombre completo/, 'A');
    type(/Foto de perfil/, 'ftp://x');
    submit();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.getElementById('perfil-name-error')?.textContent).toContain(
      'entre 2 y 80'
    );
    expect(
      document.getElementById('perfil-photoUrl-error')?.textContent
    ).toContain('URL http(s)');
    expect(
      screen.getByLabelText(/Nombre completo/).getAttribute('aria-invalid')
    ).toBe('true');
    expect(
      screen
        .getAllByRole('alert')
        .some((el) => el.textContent?.includes('Revisá los campos'))
    ).toBe(true);
  });

  it('limpia el error de un campo cuando se vuelve a editar', () => {
    render(<ProfileEditForm profile={profile} />);

    type(/Nombre completo/, 'A');
    submit();
    expect(document.getElementById('perfil-name-error')).not.toBeNull();

    type(/Nombre completo/, 'Ana María');
    expect(document.getElementById('perfil-name-error')).toBeNull();
  });

  it('envía el perfil completo con PATCH y confirma el guardado', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ data: { ...profile, headline: 'Nuevo titular' } })
    );
    const onSaved = vi.fn();
    render(<ProfileEditForm profile={profile} onSaved={onSaved} />);

    type(/Titular profesional/, 'Nuevo titular');
    submit();

    await waitFor(() => {
      expect(
        screen.getByText('Tu perfil se actualizó correctamente.')
      ).toBeTruthy();
    });

    const [url, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(url).toBe('/api/profiles/user-ana');
    expect(init.method).toBe('PATCH');
    expect(body.headline).toBe('Nuevo titular');
    expect(body.experience).toHaveLength(1);
    expect(body.education).toHaveLength(1);
    expect(body.skills).toEqual(['Astro']);
    expect(body.photoUrl).toBeNull();
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(
      screen
        .getByRole('link', { name: 'Ver mi perfil público' })
        .getAttribute('href')
    ).toBe('/perfiles/user-ana');
  });

  it('deshabilita el envío y avisa mientras se guarda', async () => {
    let resolve!: (value: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)));
    render(<ProfileEditForm profile={profile} />);

    submit();

    const button = await screen.findByRole('button', { name: 'Guardando…' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen
        .getByRole('form', { name: /editar perfil/i })
        .getAttribute('aria-busy')
    ).toBe('true');

    submit();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolve(jsonResponse({ data: profile }));
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Guardar cambios' })
      ).toBeTruthy();
    });
  });

  it('muestra los errores por campo devueltos por el servidor (422)', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Revisá los campos marcados.',
            fieldErrors: { headline: 'Titular rechazado por el servidor.' },
          },
        },
        422
      )
    );
    render(<ProfileEditForm profile={profile} />);

    submit();

    await waitFor(() => {
      expect(
        document.getElementById('perfil-headline-error')?.textContent
      ).toBe('Titular rechazado por el servidor.');
    });
  });

  it('muestra un error general si la sesión expiró o la red falla', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          error: { code: 'UNAUTHORIZED', message: 'Necesitás iniciar sesión.' },
        },
        401
      )
    );
    render(<ProfileEditForm profile={profile} />);

    submit();
    await waitFor(() => {
      expect(screen.getByText('Necesitás iniciar sesión.')).toBeTruthy();
    });

    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    submit();
    await waitFor(() => {
      expect(
        screen.getByText(/No se pudo conectar con el servidor/)
      ).toBeTruthy();
    });
  });

  it('retira el mensaje de éxito al volver a editar', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: profile }));
    render(<ProfileEditForm profile={profile} />);

    submit();
    await screen.findByText('Tu perfil se actualizó correctamente.');

    type(/Ubicación/, 'Córdoba');
    expect(
      screen.queryByText('Tu perfil se actualizó correctamente.')
    ).toBeNull();
  });

  it('permite agregar habilidades y las envía al guardar', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: profile }));
    render(<ProfileEditForm profile={profile} />);

    fireEvent.input(screen.getByLabelText('Agregar habilidad'), {
      target: { value: 'Tailwind CSS' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar' }));
    submit();

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.skills).toEqual(['Astro', 'Tailwind CSS']);
  });

  it('permite editar la experiencia y la envía al guardar', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: profile }));
    render(<ProfileEditForm profile={profile} />);

    fireEvent.input(screen.getByLabelText(/Puesto/), {
      target: { value: 'Tech Lead' },
    });
    submit();

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.experience[0]).toMatchObject({
      id: 'exp-1',
      role: 'Tech Lead',
      endDate: null,
    });
  });

  it('valida las filas de experiencia nuevas antes de enviar', () => {
    render(<ProfileEditForm profile={profile} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Agregar experiencia' })
    );
    submit();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      document.getElementById('perfil-experience-1-role-error')
    ).not.toBeNull();
    expect(
      document.getElementById('perfil-experience-1-startDate-error')
    ).not.toBeNull();
  });

  it('permite editar la formación y envía los años como números', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: profile }));
    render(<ProfileEditForm profile={profile} />);

    fireEvent.input(screen.getByLabelText(/Año de fin/), {
      target: { value: '' },
    });
    fireEvent.input(screen.getByLabelText(/Institución/), {
      target: { value: 'UNLP' },
    });
    submit();

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.education[0]).toMatchObject({
      id: 'edu-1',
      institution: 'UNLP',
      startYear: 2016,
      endYear: null,
    });
  });

  it('lleva el foco al primer campo inválido y cuenta los errores', async () => {
    render(<ProfileEditForm profile={profile} />);

    type(/Titular profesional/, '');
    type(/Nombre completo/, 'A');
    submit();

    await waitFor(() => {
      expect(document.activeElement?.id).toBe('perfil-name');
    });
    expect(screen.getByText(/2 campos con errores/)).toBeTruthy();
  });

  it('prioriza el orden visual: experiencia antes que habilidades', async () => {
    render(<ProfileEditForm profile={profile} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Agregar experiencia' })
    );
    submit();

    await waitFor(() => {
      expect(document.activeElement?.id).toBe('perfil-experience-1-role');
    });
  });

  it('enfoca el campo que el servidor marcó con error (422)', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Revisá los campos marcados.',
            fieldErrors: { location: 'Ubicación rechazada.' },
          },
        },
        422
      )
    );
    render(<ProfileEditForm profile={profile} />);

    submit();

    await waitFor(() => {
      expect(document.activeElement?.id).toBe('perfil-location');
    });
  });

  it('enfoca el mensaje cuando el error no pertenece a un campo', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error: { code: 'UNAUTHORIZED', message: 'Necesitás iniciar sesión.' },
        },
        401
      )
    );
    render(<ProfileEditForm profile={profile} />);

    submit();

    await waitFor(() => {
      expect(document.activeElement?.getAttribute('role')).toBe('alert');
    });
    expect(document.activeElement?.textContent).toContain(
      'Necesitás iniciar sesión.'
    );
  });

  it('no mueve el foco tras un guardado exitoso', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: profile }));
    render(<ProfileEditForm profile={profile} />);

    screen.getByLabelText(/Ubicación/).focus();
    submit();
    await screen.findByText('Tu perfil se actualizó correctamente.');

    expect(document.activeElement?.id).toBe('perfil-location');
  });

  it('muestra el contador de la presentación', () => {
    render(<ProfileEditForm profile={profile} />);

    expect(document.getElementById('perfil-about-counter')?.textContent).toBe(
      '4 / 2000 caracteres'
    );
    type(/Acerca de vos/, 'Hola mundo');
    expect(document.getElementById('perfil-about-counter')?.textContent).toBe(
      '10 / 2000 caracteres'
    );
  });

  it('actualiza la vista previa de la foto al escribir la URL', () => {
    render(<ProfileEditForm profile={profile} />);

    expect(
      screen.getByRole('img', { name: 'Vista previa con tus iniciales' })
    ).toBeTruthy();

    type(/Foto de perfil/, 'https://example.com/ana.png');

    expect(
      screen.getByRole('img', { name: /Vista previa de la foto de Ana Torres/ })
    ).toBeTruthy();
  });

  function fireBeforeUnload() {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event;
  }

  it('no advierte al salir si no hay cambios', () => {
    render(<ProfileEditForm profile={profile} />);

    expect(fireBeforeUnload().defaultPrevented).toBe(false);
  });

  it('advierte al salir con cambios sin guardar y deja de hacerlo al guardar', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: profile }));
    render(<ProfileEditForm profile={profile} />);

    type(/Ubicación/, 'Córdoba');
    expect(fireBeforeUnload().defaultPrevented).toBe(true);

    submit();
    await screen.findByText('Tu perfil se actualizó correctamente.');

    // Preact limpia los efectos de forma asíncrona.
    await waitFor(() => {
      expect(fireBeforeUnload().defaultPrevented).toBe(false);
    });
  });

  it('deja de advertir si se revierte el cambio a mano', async () => {
    render(<ProfileEditForm profile={profile} />);

    type(/Ubicación/, 'Córdoba');
    type(/Ubicación/, 'Buenos Aires');

    await waitFor(() => {
      expect(fireBeforeUnload().defaultPrevented).toBe(false);
    });
  });

  it('retira el aviso al desmontar el formulario', async () => {
    const { unmount } = render(<ProfileEditForm profile={profile} />);

    type(/Ubicación/, 'Córdoba');
    unmount();

    await waitFor(() => {
      expect(fireBeforeUnload().defaultPrevented).toBe(false);
    });
  });
});
