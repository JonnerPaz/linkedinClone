import { useEffect, useState } from 'preact/hooks';
import { isValidPhotoUrl } from '../../lib/shared/validation';
import { getInitials } from './format';

export interface PhotoPreviewProps {
  name: string;
  photoUrl: string;
}

export function PhotoPreview({ name, photoUrl }: PhotoPreviewProps) {
  const url = photoUrl.trim();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [url]);

  const showImage = url !== '' && isValidPhotoUrl(url) && failedUrl !== url;
  const baseClass =
    'h-20 w-20 shrink-0 rounded-full border border-border-subtle';

  return (
    <div class="flex items-center gap-3" aria-live="polite">
      {showImage ? (
        <img
          src={url}
          alt={`Vista previa de la foto de ${name || 'tu perfil'}`}
          class={`${baseClass} bg-surface-muted object-cover`}
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <span
          role="img"
          aria-label="Vista previa con tus iniciales"
          class={`${baseClass} inline-flex items-center justify-center bg-brand-50 text-xl font-bold text-brand-700`}
        >
          {getInitials(name)}
        </span>
      )}

      <p class="text-xs text-ink-muted">
        {failedUrl === url && url !== ''
          ? 'No se pudo cargar la imagen. Revisá la URL o usá tus iniciales.'
          : showImage
            ? 'Así se verá tu foto de perfil.'
            : 'Sin foto: se muestran tus iniciales.'}
      </p>
    </div>
  );
}

export default PhotoPreview;
