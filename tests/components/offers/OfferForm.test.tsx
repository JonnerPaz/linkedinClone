// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/preact';
import OfferForm from '../../../src/components/offers/OfferForm';
import type { JobOffer } from '../../../src/lib/types';

const createdOffer: JobOffer = {
  id: 'offer-new',
  ownerId: 'user-maria',
  title: 'Backend Developer',
  company: 'Acme',
  location: 'Montevideo, Uruguay',
  modality: 'remote',
  description:
    'Buscamos una persona para construir APIs robustas y escalables.',
  requirements: ['Node.js'],
  status: 'active',
  createdAt: '2026-11-20T10:00:00.000Z',
  updatedAt: '2026-11-20T10:00:00.000Z',
};

const initialValues = {
  title: 'Frontend Developer',
  company: 'Solaris Tech',
  location: 'Buenos Aires, Argentina',
  modality: 'hybrid' as const,
  description: 'Descripción inicial suficientemente larga para la oferta.',
  requirements: ['TypeScript', 'Astro'],
};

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

function fillValidForm(): void {
  fireEvent.input(screen.getByLabelText('Título'), {
    target: { value: 'Backend Developer' },
  });
  fireEvent.input(screen.getByLabelText('Empresa'), {
    target: { value: 'Acme' },
  });
  fireEvent.input(screen.getByLabelText('Ubicación'), {
    target: { value: 'Montevideo, Uruguay' },
  });
  fireEvent.change(screen.getByLabelText('Modalidad'), {
    target: { value: 'remote' },
  });
  fireEvent.input(screen.getByLabelText('Descripción'), {
    target: { value: 'Buscamos una persona para construir APIs robustas.' },
  });
  fireEvent.input(screen.getByLabelText('Requisito 1'), {
    target: { value: 'Node.js' },
  });
}

describe('OfferForm', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renderiza el formulario de creación con todos los campos', () => {
    render(<OfferForm mode="create" />);

    expect(screen.getByLabelText('Título')).toBeTruthy();
    expect(screen.getByLabelText('Empresa')).toBeTruthy();
    expect(screen.getByLabelText('Ubicación')).toBeTruthy();
    expect(screen.getByLabelText('Modalidad')).toBeTruthy();
    expect(screen.getByLabelText('Descripción')).toBeTruthy();
    expect(screen.getByLabelText('Requisito 1')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Publicar oferta' })
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Cancelar' }).getAttribute('href')
    ).toBe('/ofertas');
  });

  it('renderiza el formulario de edición con los valores iniciales', () => {
    render(
      <OfferForm
        mode="edit"
        offerId="offer-001"
        initialValues={initialValues}
      />
    );

    expect((screen.getByLabelText('Título') as HTMLInputElement).value).toBe(
      'Frontend Developer'
    );
    expect((screen.getByLabelText('Empresa') as HTMLInputElement).value).toBe(
      'Solaris Tech'
    );
    expect(
      (screen.getByLabelText('Modalidad') as HTMLSelectElement).value
    ).toBe('hybrid');
    expect(
      (screen.getByLabelText('Requisito 1') as HTMLInputElement).value
    ).toBe('TypeScript');
    expect(
      (screen.getByLabelText('Requisito 2') as HTMLInputElement).value
    ).toBe('Astro');
    expect(
      screen.getByRole('button', { name: 'Guardar cambios' })
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Cancelar' }).getAttribute('href')
    ).toBe('/ofertas/offer-001');
  });

  it('valida en cliente, enfoca el primer error y no llama a la API', () => {
    render(<OfferForm mode="create" />);

    fireEvent.click(screen.getByRole('button', { name: 'Publicar oferta' }));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      screen.getByText('Revisa los campos marcados antes de continuar.')
    ).toBeTruthy();

    const title = screen.getByLabelText('Título');
    expect(title.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(title);
    expect(
      screen.getByText('El título debe tener entre 3 y 100 caracteres.')
    ).toBeTruthy();
  });

  it('envía POST /api/offers con el payload normalizado y llama a onSuccess', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse({ data: createdOffer }, 201)
    );
    const onSuccess = vi.fn();

    render(<OfferForm mode="create" onSuccess={onSuccess} />);
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar oferta' }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(createdOffer);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/offers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: expect.any(String),
    });

    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload).toEqual({
      title: 'Backend Developer',
      company: 'Acme',
      location: 'Montevideo, Uruguay',
      modality: 'remote',
      description: 'Buscamos una persona para construir APIs robustas.',
      requirements: ['Node.js'],
    });
    expect(screen.getByText('Oferta publicada. Redirigiendo…')).toBeTruthy();
  });

  it('envía PATCH /api/offers/:id en modo edición', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse({ data: { ...createdOffer, id: 'offer-001' } }, 200)
    );
    const onSuccess = vi.fn();

    render(
      <OfferForm
        mode="edit"
        offerId="offer-001"
        initialValues={initialValues}
        onSuccess={onSuccess}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/offers/offer-001',
      expect.objectContaining({ method: 'PATCH' })
    );
    expect(screen.getByText('Cambios guardados. Redirigiendo…')).toBeTruthy();
  });

  it('redirige al detalle cuando no se provee onSuccess', async () => {
    const assignSpy = vi
      .spyOn(window.location, 'assign')
      .mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse({ data: createdOffer }, 201)
    );

    render(<OfferForm mode="create" />);
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar oferta' }));

    await waitFor(() => {
      expect(assignSpy).toHaveBeenCalledWith('/ofertas/offer-new');
    });
  });

  it('muestra los fieldErrors y el mensaje ante 422 VALIDATION_ERROR', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Revisa los campos marcados.',
            fieldErrors: { title: 'El título ya existe.' },
          },
        },
        422
      )
    );
    const onSuccess = vi.fn();

    render(<OfferForm mode="create" onSuccess={onSuccess} />);
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar oferta' }));

    await waitFor(() => {
      expect(screen.getByText('El título ya existe.')).toBeTruthy();
    });

    expect(screen.getByText('Revisa los campos marcados.')).toBeTruthy();
    expect(screen.getByLabelText('Título').getAttribute('aria-invalid')).toBe(
      'true'
    );
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('muestra el mensaje del servidor ante 409 OFFER_WITHDRAWN', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse(
        {
          error: {
            code: 'OFFER_WITHDRAWN',
            message: 'No se puede editar una oferta retirada.',
          },
        },
        409
      )
    );

    render(
      <OfferForm
        mode="edit"
        offerId="offer-002"
        initialValues={initialValues}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => {
      expect(
        screen.getByText('No se puede editar una oferta retirada.')
      ).toBeTruthy();
    });
  });

  it('usa el mensaje de respaldo ante una respuesta no-JSON', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('Internal Server Error', {
        status: 500,
        headers: { 'Content-Type': 'text/plain' },
      })
    );

    render(<OfferForm mode="create" />);
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar oferta' }));

    await waitFor(() => {
      expect(screen.getByText('No se pudo publicar la oferta.')).toBeTruthy();
    });
  });

  it('avisa cuando la respuesta exitosa no tiene una oferta válida', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse({ data: { unexpected: true } }, 201)
    );
    const onSuccess = vi.fn();

    render(<OfferForm mode="create" onSuccess={onSuccess} />);
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar oferta' }));

    await waitFor(() => {
      expect(
        screen.getByText('La respuesta del servidor no es válida.')
      ).toBeTruthy();
    });
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('muestra el error de conexión cuando fetch rechaza', async () => {
    fetchMock.mockRejectedValueOnce(new Error('Network error'));

    render(<OfferForm mode="create" />);
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar oferta' }));

    await waitFor(() => {
      expect(
        screen.getByText(
          'No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.'
        )
      ).toBeTruthy();
    });
  });

  it('permite agregar y quitar requisitos respetando el mínimo', () => {
    render(<OfferForm mode="create" />);

    expect(
      (
        screen.getByRole('button', {
          name: 'Quitar requisito 1',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Agregar requisito' }));
    expect(screen.getByLabelText('Requisito 2')).toBeTruthy();
    expect(
      (
        screen.getByRole('button', {
          name: 'Quitar requisito 1',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Quitar requisito 2' }));
    expect(screen.queryByLabelText('Requisito 2')).toBeNull();
  });

  it('limita los requisitos a diez', () => {
    render(<OfferForm mode="create" />);
    const addButton = screen.getByRole('button', {
      name: 'Agregar requisito',
    }) as HTMLButtonElement;

    for (let index = 1; index < 10; index += 1) {
      fireEvent.click(addButton);
    }

    expect(screen.getByLabelText('Requisito 10')).toBeTruthy();
    expect(addButton.disabled).toBe(true);
  });

  it('bloquea envíos concurrentes y deshabilita los controles mientras guarda', async () => {
    const deferred = createDeferred<Response>();
    fetchMock.mockReturnValueOnce(deferred.promise);

    render(<OfferForm mode="create" onSuccess={vi.fn()} />);
    fillValidForm();
    const submitButton = screen.getByRole('button', {
      name: 'Publicar oferta',
    }) as HTMLButtonElement;
    const form = document.querySelector('form') as HTMLFormElement;

    fireEvent.click(submitButton);
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText('Guardando…')).toBeTruthy();
    });

    expect(form.getAttribute('aria-busy')).toBe('true');
    expect(submitButton.disabled).toBe(true);
    expect((screen.getByLabelText('Título') as HTMLInputElement).disabled).toBe(
      true
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    deferred.resolve(mockFetchResponse({ data: createdOffer }, 201));

    await waitFor(() => {
      expect(form.getAttribute('aria-busy')).toBe('false');
    });
    expect(submitButton.disabled).toBe(false);
  });

  it('limpia el error del campo al escribir', () => {
    render(<OfferForm mode="create" />);
    fireEvent.click(screen.getByRole('button', { name: 'Publicar oferta' }));

    expect(
      screen.getByText('El título debe tener entre 3 y 100 caracteres.')
    ).toBeTruthy();

    fireEvent.input(screen.getByLabelText('Título'), {
      target: { value: 'Backend' },
    });

    expect(
      screen.queryByText('El título debe tener entre 3 y 100 caracteres.')
    ).toBeNull();
    expect(
      screen.getByLabelText('Título').getAttribute('aria-invalid')
    ).toBeNull();
    expect(
      screen.queryByText('Revisa los campos marcados antes de continuar.')
    ).toBeNull();
  });
});
