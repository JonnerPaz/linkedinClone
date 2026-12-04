import { useEffect, useState } from 'preact/hooks';
import {
  AttachmentStorageError,
  getAttachmentStore,
  type AttachmentStore,
} from '../../lib/client/indexeddb';

export interface AttachmentOpenerProps {
  attachmentId: string;
  fileName: string;
  store?: AttachmentStore;
}

type Availability = 'checking' | 'available' | 'missing';

const MISSING_MESSAGE =
  'El archivo no está disponible en este navegador. Se adjuntó desde otro dispositivo o se borraron los datos del sitio.';
const OPEN_FALLBACK = 'No se pudo abrir el archivo adjunto.';

export function AttachmentOpener({
  attachmentId,
  fileName,
  store,
}: AttachmentOpenerProps) {
  const [availability, setAvailability] = useState<Availability>('checking');
  const [opening, setOpening] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function resolveStore(): AttachmentStore {
    return store ?? getAttachmentStore();
  }

  useEffect(() => {
    let cancelled = false;
    setAvailability('checking');
    setErrorMessage(null);

    resolveStore()
      .has(attachmentId)
      .then((found) => {
        if (!cancelled) {
          setAvailability(found ? 'available' : 'missing');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAvailability('missing');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attachmentId]);

  async function handleOpen(): Promise<void> {
    if (opening) {
      return;
    }

    setOpening(true);
    setErrorMessage(null);

    try {
      await resolveStore().open(attachmentId);
    } catch (error) {
      if (error instanceof AttachmentStorageError) {
        if (error.code === 'NOT_FOUND') {
          setAvailability('missing');
        }
        setErrorMessage(error.message);
      } else {
        setErrorMessage(OPEN_FALLBACK);
      }
    } finally {
      setOpening(false);
    }
  }

  const isMissing = availability === 'missing';

  return (
    <div>
      <button
        type="button"
        class="btn btn-secondary"
        onClick={handleOpen}
        disabled={opening || isMissing}
        aria-busy={opening ? 'true' : 'false'}
      >
        {opening ? 'Abriendo…' : 'Abrir archivo'}
        <span class="sr-only"> {fileName}</span>
      </button>

      {isMissing && !errorMessage && (
        <p role="status" class="mt-1.5 text-sm text-warning-700">
          {MISSING_MESSAGE}
        </p>
      )}

      {errorMessage && (
        <p role="alert" class="mt-1.5 text-sm font-medium text-danger-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

export default AttachmentOpener;
