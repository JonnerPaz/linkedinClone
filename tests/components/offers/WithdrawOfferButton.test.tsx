// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/preact';
import WithdrawOfferButton from '../../../src/components/offers/WithdrawOfferButton';
import type { JobOffer } from '../../../src/lib/types';

const offer: JobOffer = {
  id: 'offer-001',
  ownerId: 'user-maria',
  title: 'Frontend Developer',
  company: 'Solaris Tech',
  location: 'Buenos Aires, Argentina',
  modality: 'hybrid',
  description: 'Descripción suficientemente larga para la oferta.',
  requirements: ['TypeScript'],
  status: 'active',
  createdAt: '2026-11-01T12:00:00.000Z',
  updatedAt: '2026-11-01T12:00:00.000Z',
};

const withdrawnOffer: JobOffer = { ...offer, status: 'withdrawn' };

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

describe('WithdrawOfferButton', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let reloadSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    reloadSpy = vi
      .spyOn(window.location, 'reload')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('muestra la confirmación con el título y enfoca el botón de confirmar', () => {
    render(
      <WithdrawOfferButton offerId="offer-001" offerTitle={offer.title} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Retirar oferta' }));

    expect(
      screen.getByRole('group', { name: 'Confirmar retiro de oferta' })
    ).toBeTruthy();
    expect(
      screen.getByText(
        '¿Confirmas retirar «Frontend Developer»? Esta acción no se puede deshacer.'
      )
    ).toBeTruthy();

    const confirm = screen.getByRole('button', { name: 'Confirmar retiro' });
    expect(document.activeElement).toBe(confirm);
  });

  it('usa un mensaje genérico cuando no se provee título', () => {
    render(<WithdrawOfferButton offerId="offer-001" />);
    fireEvent.click(screen.getByRole('button', { name: 'Retirar oferta' }));

    expect(
      screen.getByText(
        '¿Confirmas retirar esta oferta? Esta acción no se puede deshacer.'
      )
    ).toBeTruthy();
  });

  it('permite cancelar la confirmación', () => {
    render(
      <WithdrawOfferButton offerId="offer-001" offerTitle={offer.title} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Retirar oferta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('button', { name: 'Retirar oferta' })).toBeTruthy();
    expect(screen.queryByRole('group')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('envía DELETE y llama a onWithdrawn con la oferta retirada', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse({ data: withdrawnOffer }, 200)
    );
    const onWithdrawn = vi.fn();

    render(
      <WithdrawOfferButton
        offerId="offer-001"
        offerTitle={offer.title}
        onWithdrawn={onWithdrawn}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Retirar oferta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar retiro' }));

    await waitFor(() => {
      expect(onWithdrawn).toHaveBeenCalledWith(withdrawnOffer);
    });

    expect(fetchMock).toHaveBeenCalledWith('/api/offers/offer-001', {
      method: 'DELETE',
    });
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('recarga la página cuando no se provee onWithdrawn', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse({ data: withdrawnOffer }, 200)
    );

    render(<WithdrawOfferButton offerId="offer-001" />);

    fireEvent.click(screen.getByRole('button', { name: 'Retirar oferta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar retiro' }));

    await waitFor(() => {
      expect(reloadSpy).toHaveBeenCalledTimes(1);
    });
  });

  it('muestra el mensaje del servidor ante un error 403', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse(
        {
          error: {
            code: 'FORBIDDEN',
            message: 'No tienes permiso para retirar esta oferta.',
          },
        },
        403
      )
    );

    render(<WithdrawOfferButton offerId="offer-001" />);

    fireEvent.click(screen.getByRole('button', { name: 'Retirar oferta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar retiro' }));

    await waitFor(() => {
      expect(
        screen.getByText('No tienes permiso para retirar esta oferta.')
      ).toBeTruthy();
    });

    expect(
      screen.getByRole('button', { name: 'Confirmar retiro' })
    ).toBeTruthy();
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('usa el mensaje de respaldo ante una respuesta no-JSON', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('Internal Server Error', {
        status: 500,
        headers: { 'Content-Type': 'text/plain' },
      })
    );

    render(<WithdrawOfferButton offerId="offer-001" />);

    fireEvent.click(screen.getByRole('button', { name: 'Retirar oferta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar retiro' }));

    await waitFor(() => {
      expect(screen.getByText('No se pudo retirar la oferta.')).toBeTruthy();
    });
  });

  it('avisa cuando la respuesta exitosa no es válida', async () => {
    fetchMock.mockResolvedValueOnce(
      mockFetchResponse({ data: { unexpected: true } }, 200)
    );

    render(<WithdrawOfferButton offerId="offer-001" />);

    fireEvent.click(screen.getByRole('button', { name: 'Retirar oferta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar retiro' }));

    await waitFor(() => {
      expect(
        screen.getByText('La respuesta del servidor no es válida.')
      ).toBeTruthy();
    });
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('muestra el error de conexión cuando fetch rechaza', async () => {
    fetchMock.mockRejectedValueOnce(new Error('Network error'));

    render(<WithdrawOfferButton offerId="offer-001" />);

    fireEvent.click(screen.getByRole('button', { name: 'Retirar oferta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar retiro' }));

    await waitFor(() => {
      expect(
        screen.getByText(
          'No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.'
        )
      ).toBeTruthy();
    });
  });

  it('bloquea confirmaciones concurrentes y muestra el estado de envío', async () => {
    const deferred = createDeferred<Response>();
    fetchMock.mockReturnValueOnce(deferred.promise);

    render(<WithdrawOfferButton offerId="offer-001" onWithdrawn={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Retirar oferta' }));
    const confirm = screen.getByRole('button', {
      name: 'Confirmar retiro',
    }) as HTMLButtonElement;
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => {
      expect(screen.getByText('Retirando…')).toBeTruthy();
    });

    expect(confirm.disabled).toBe(true);
    expect(confirm.getAttribute('aria-busy')).toBe('true');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    deferred.resolve(mockFetchResponse({ data: withdrawnOffer }, 200));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Confirmar retiro' })
      ).toBeTruthy();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
