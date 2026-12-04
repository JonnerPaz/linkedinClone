import type { TargetedEvent } from 'preact';
import { useId, useRef, useState } from 'preact/hooks';
import {
  buildApplicationPayload,
  createEmptyApplicationForm,
  getAttachmentError,
  getFirstApplicationErrorField,
  MAX_APPLICATION_MESSAGE_LENGTH,
  validateApplicationForm,
  type ApplicationFormValues,
} from '../../lib/client/applicationValidation';
import { submitApplication } from '../../lib/client/applicationsApi';
import { validateFile } from '../../lib/client/fileValidation';
import {
  getAttachmentStore,
  type AttachmentStore,
} from '../../lib/client/indexeddb';
import { hasFieldErrors, type FieldErrors } from '../../lib/shared/validation';
import type { Application, AttachmentMeta } from '../../lib/types';
import { FilePicker } from './FilePicker';

export interface ApplyFormProps {
  offerId: string;
  offerTitle?: string;
  onSuccess?: (application: Application) => void;
  store?: AttachmentStore;
}

type FormStatus = 'idle' | 'saving-file' | 'submitting' | 'success' | 'error';

const FILE_SAVE_FALLBACK = 'No se pudo guardar el archivo en este navegador.';

function withoutAttachmentErrors(errors: FieldErrors): FieldErrors {
  const next: FieldErrors = {};
  for (const [key, value] of Object.entries(errors)) {
    if (key !== 'attachment' && !key.startsWith('attachment.')) {
      next[key] = value;
    }
  }
  return next;
}

export function ApplyForm({
  offerId,
  offerTitle,
  onSuccess,
  store,
}: ApplyFormProps) {
  const baseId = useId();
  const messageId = `${baseId}-message`;
  const attachmentId = `${baseId}-attachment`;

  const inFlight = useRef(false);
  const submitted = useRef(false);
  const selectionToken = useRef(0);
  const attachmentRef = useRef<AttachmentMeta | null>(null);

  const [values, setValues] = useState<ApplicationFormValues>(
    createEmptyApplicationForm
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<FormStatus>('idle');
  const [formError, setFormError] = useState<string | null>(null);

  const isSaving = status === 'saving-file';
  const isSubmitting = status === 'submitting';
  const isSuccess = status === 'success';
  const isLocked = isSubmitting || isSuccess;
  const attachmentError = getAttachmentError(errors);

  function resolveStore(): AttachmentStore {
    return store ?? getAttachmentStore();
  }

  function discardStoredFile(id: string): void {
    resolveStore()
      .delete(id)
      .catch(() => {});
  }

  function setAttachment(attachment: AttachmentMeta | null): void {
    attachmentRef.current = attachment;
    setValues((current) => ({ ...current, attachment }));
  }

  function focusFirstError(nextErrors: FieldErrors): void {
    const first = getFirstApplicationErrorField(nextErrors);
    const targetId =
      first === 'message'
        ? messageId
        : first === 'attachment'
          ? `${attachmentId}-trigger`
          : null;

    const element = targetId ? document.getElementById(targetId) : null;
    if (element instanceof HTMLElement) {
      element.focus();
    }
  }

  function handleMessageInput(value: string): void {
    setValues((current) => ({ ...current, message: value }));
    setErrors((current) => {
      if (!('message' in current)) {
        return current;
      }
      const next = { ...current };
      delete next.message;
      return next;
    });
    setFormError(null);
  }

  async function handleSelectFile(file: File): Promise<void> {
    const token = ++selectionToken.current;
    setFormError(null);

    const fileError = validateFile(file);
    if (fileError) {
      setErrors((current) => ({
        ...withoutAttachmentErrors(current),
        attachment: fileError,
      }));
      return;
    }

    setErrors((current) => withoutAttachmentErrors(current));
    setStatus('saving-file');

    try {
      const meta = await resolveStore().save(file);

      if (token !== selectionToken.current) {
        discardStoredFile(meta.id);
        return;
      }

      const previous = attachmentRef.current;
      setAttachment(meta);
      setStatus('idle');

      if (previous) {
        discardStoredFile(previous.id);
      }
    } catch (error) {
      if (token !== selectionToken.current) {
        return;
      }

      setErrors((current) => ({
        ...current,
        attachment: error instanceof Error ? error.message : FILE_SAVE_FALLBACK,
      }));
      setStatus('idle');
    }
  }

  function handleRemoveFile(): void {
    selectionToken.current += 1;

    const current = attachmentRef.current;
    setAttachment(null);
    setErrors((currentErrors) => withoutAttachmentErrors(currentErrors));
    setFormError(null);
    setStatus('idle');

    if (current) {
      discardStoredFile(current.id);
    }
  }

  async function handleSubmit(
    event: TargetedEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    if (inFlight.current || submitted.current || isSaving) {
      return;
    }

    const nextErrors = validateApplicationForm(offerId, values);
    if (hasFieldErrors(nextErrors)) {
      setErrors(nextErrors);
      setStatus('error');
      setFormError('Revisa los campos marcados antes de continuar.');
      focusFirstError(nextErrors);
      return;
    }

    inFlight.current = true;
    setStatus('submitting');
    setErrors({});
    setFormError(null);

    try {
      const result = await submitApplication(
        buildApplicationPayload(offerId, values)
      );

      if (!result.ok) {
        const fieldErrors = result.fieldErrors ?? {};
        if (hasFieldErrors(fieldErrors)) {
          setErrors(fieldErrors);
          focusFirstError(fieldErrors);
        }

        setFormError(fieldErrors.form ?? fieldErrors.offerId ?? result.message);
        setStatus('error');
        return;
      }

      submitted.current = true;
      setStatus('success');

      if (onSuccess) {
        onSuccess(result.application);
      } else {
        const id = encodeURIComponent(result.application.id);
        window.location.assign(`/postulaciones?enviada=${id}`);
      }
    } finally {
      inFlight.current = false;
    }
  }

  const formLabel = offerTitle
    ? `Postularme a ${offerTitle}`
    : 'Formulario de postulación';

  const submitLabel = isSubmitting
    ? 'Enviando…'
    : isSuccess
      ? 'Postulación enviada'
      : 'Enviar postulación';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-busy={isSubmitting ? 'true' : 'false'}
      aria-label={formLabel}
    >
      {isSuccess && (
        <p
          role="status"
          class="mb-4 rounded-md border border-success-200 bg-success-50 px-3 py-2 text-sm font-medium text-success-700"
        >
          Postulación enviada. Redirigiendo a Mis postulaciones…
        </p>
      )}

      {formError && (
        <p
          role="alert"
          class="mb-4 rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700"
        >
          {formError}
        </p>
      )}

      <div>
        <label for={messageId} class="form-label">
          Mensaje de presentación
        </label>
        <p id={`${messageId}-hint`} class="mb-2 text-sm text-ink-secondary">
          Cuenta por qué eres buen candidato (entre 10 y{' '}
          {MAX_APPLICATION_MESSAGE_LENGTH} caracteres).
        </p>
        <textarea
          id={messageId}
          name="message"
          rows={5}
          value={values.message}
          onInput={(event) => handleMessageInput(event.currentTarget.value)}
          aria-invalid={errors.message ? 'true' : undefined}
          aria-describedby={
            errors.message
              ? `${messageId}-hint ${messageId}-error`
              : `${messageId}-hint`
          }
          class="form-control"
          disabled={isLocked}
          required
        />
        <p class="mt-1 text-right text-xs text-ink-muted" aria-hidden="true">
          {values.message.length}/{MAX_APPLICATION_MESSAGE_LENGTH}
        </p>
        {errors.message && (
          <p
            id={`${messageId}-error`}
            role="alert"
            class="mt-1.5 text-sm font-medium text-danger-700"
          >
            {errors.message}
          </p>
        )}
      </div>

      <div class="mt-5">
        <FilePicker
          id={attachmentId}
          file={values.attachment}
          error={attachmentError}
          disabled={isLocked}
          busy={isSaving}
          onSelect={handleSelectFile}
          onRemove={handleRemoveFile}
        />
      </div>

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          class="btn btn-primary"
          disabled={isLocked || isSaving}
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

export default ApplyForm;
