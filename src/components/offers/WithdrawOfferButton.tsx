import { useEffect, useRef, useState } from 'preact/hooks';
import type { ApiErrorBody, ApiResponse, JobOffer } from '../../lib/types';

export interface WithdrawOfferButtonProps {
  offerId: string;
  offerTitle?: string;
  onWithdrawn?: (offer: JobOffer) => void;
}

async function parseJsonSafely(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) {
    return fallback;
  }

  const error = (payload as Partial<ApiErrorBody>).error;
  if (!error || typeof error !== 'object') {
    return fallback;
  }

  if (typeof error.message === 'string' && error.message.trim().length > 0) {
    return error.message.trim();
  }

  return fallback;
}

function isValidWithdrawPayload(
  payload: unknown
): payload is Extract<ApiResponse<JobOffer>, { data: unknown }> {
  if (!payload || typeof payload !== 'object' || !('data' in payload)) {
    return false;
  }

  const data = (payload as { data?: unknown }).data;
  return (
    Boolean(data) &&
    typeof data === 'object' &&
    typeof (data as { id?: unknown }).id === 'string'
  );
}

export function WithdrawOfferButton({
  offerId,
  offerTitle,
  onWithdrawn,
}: WithdrawOfferButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inFlight = useRef(false);
  const confirmRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (confirming) {
      confirmRef.current?.focus();
    }
  }, [confirming]);

  async function handleWithdraw(): Promise<void> {
    if (inFlight.current) {
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/offers/${offerId}`, {
        method: 'DELETE',
      });
      const payload = await parseJsonSafely(response);

      if (!response.ok) {
        setErrorMessage(
          extractErrorMessage(payload, 'No se pudo retirar la oferta.')
        );
        return;
      }

      if (!isValidWithdrawPayload(payload)) {
        setErrorMessage('La respuesta del servidor no es válida.');
        return;
      }

      if (onWithdrawn) {
        onWithdrawn(payload.data);
      } else {
        window.location.reload();
      }
    } catch {
      setErrorMessage(
        'No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.'
      );
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  if (!confirming) {
    return (
      <div>
        <button
          type="button"
          class="btn btn-danger"
          onClick={() => {
            setErrorMessage(null);
            setConfirming(true);
          }}
        >
          Retirar oferta
        </button>
        {errorMessage && (
          <p role="alert" class="mt-1.5 text-sm font-medium text-danger-700">
            {errorMessage}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Confirmar retiro de oferta"
      class="rounded-md border border-danger-200 bg-danger-50 p-3"
    >
      <p class="text-sm font-medium text-danger-700">
        {offerTitle
          ? `¿Confirmas retirar «${offerTitle}»? Esta acción no se puede deshacer.`
          : '¿Confirmas retirar esta oferta? Esta acción no se puede deshacer.'}
      </p>
      <div class="mt-2 flex flex-wrap gap-2">
        <button
          ref={confirmRef}
          type="button"
          class="btn btn-danger"
          onClick={handleWithdraw}
          disabled={submitting}
          aria-busy={submitting ? 'true' : 'false'}
        >
          {submitting ? 'Retirando…' : 'Confirmar retiro'}
        </button>
        <button
          type="button"
          class="btn btn-secondary"
          onClick={() => setConfirming(false)}
          disabled={submitting}
        >
          Cancelar
        </button>
      </div>
      {errorMessage && (
        <p role="alert" class="mt-2 text-sm font-medium text-danger-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

export default WithdrawOfferButton;
