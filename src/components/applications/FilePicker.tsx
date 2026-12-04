import type { TargetedEvent } from 'preact';
import { useRef } from 'preact/hooks';
import {
  FILE_ACCEPT_ATTRIBUTE,
  FILE_REQUIREMENTS_HINT,
  formatFileName,
  formatFileSize,
} from '../../lib/client/fileValidation';
import type { AttachmentMeta } from '../../lib/types';

export interface FilePickerProps {
  id: string;
  file: AttachmentMeta | null;
  error?: string | null;
  disabled?: boolean;
  busy?: boolean;
  onSelect: (file: File) => void;
  onRemove: () => void;
}

export function FilePicker({
  id,
  file,
  error = null,
  disabled = false,
  busy = false,
  onSelect,
  onRemove,
}: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const summaryId = `${id}-summary`;
  const describedBy =
    [hintId, file ? summaryId : null, error ? errorId : null]
      .filter(Boolean)
      .join(' ') || undefined;
  const isDisabled = disabled || busy;

  function handleChange(event: TargetedEvent<HTMLInputElement>): void {
    const input = event.currentTarget;
    const selected = input.files?.[0];
    input.value = '';

    if (selected) {
      onSelect(selected);
    }
  }

  function handleRemove(): void {
    onRemove();
    triggerRef.current?.focus();
  }

  return (
    <div>
      <label for={id} class="form-label">
        Archivo adjunto
      </label>
      <p id={hintId} class="mb-2 text-sm text-ink-secondary">
        {FILE_REQUIREMENTS_HINT}
      </p>

      <input
        ref={inputRef}
        id={id}
        name="attachment"
        type="file"
        accept={FILE_ACCEPT_ATTRIBUTE}
        class="sr-only"
        tabIndex={-1}
        onChange={handleChange}
        disabled={isDisabled}
        aria-describedby={describedBy}
        aria-invalid={error ? 'true' : undefined}
      />

      <div class="flex flex-wrap items-center gap-3">
        <button
          ref={triggerRef}
          id={`${id}-trigger`}
          type="button"
          class="btn btn-secondary"
          onClick={() => inputRef.current?.click()}
          disabled={isDisabled}
          aria-describedby={describedBy}
        >
          {file ? 'Cambiar archivo' : 'Elegir archivo'}
        </button>
        {file && (
          <button
            type="button"
            class="btn btn-ghost"
            onClick={handleRemove}
            disabled={isDisabled}
          >
            Quitar archivo
          </button>
        )}
      </div>

      {busy && (
        <p role="status" class="mt-2 text-sm text-ink-secondary">
          Guardando archivo…
        </p>
      )}

      {file && (
        <div
          id={summaryId}
          class="mt-3 rounded-md border border-border-subtle bg-surface-muted px-3 py-2 text-sm"
        >
          <p class="font-medium break-all text-ink-primary" title={file.name}>
            {formatFileName(file.name)}
          </p>
          <p class="text-ink-secondary">{formatFileSize(file.size)}</p>
        </div>
      )}

      {error && (
        <p
          id={errorId}
          role="alert"
          class="mt-1.5 text-sm font-medium text-danger-700"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export default FilePicker;
