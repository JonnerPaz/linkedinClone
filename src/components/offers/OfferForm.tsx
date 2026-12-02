import type { TargetedEvent } from 'preact';
import { useId, useRef, useState } from 'preact/hooks';
import {
  buildOfferPayload,
  createEmptyOfferForm,
  getFirstOfferErrorField,
  hasOfferFormErrors,
  validateOfferForm,
  type OfferFormValues,
} from '../../lib/client/offerValidation';
import type { FieldErrors } from '../../lib/shared/validation';
import type {
  ApiErrorBody,
  ApiResponse,
  JobOffer,
  Modality,
} from '../../lib/types';
import { RequirementsField } from './RequirementsField';

export interface OfferFormProps {
  mode: 'create' | 'edit';
  offerId?: string;
  initialValues?: OfferFormValues;
  onSuccess?: (offer: JobOffer) => void;
}

const MODALITY_OPTIONS: { value: Modality | ''; label: string }[] = [
  { value: '', label: 'Selecciona una modalidad' },
  { value: 'remote', label: 'Remoto' },
  { value: 'hybrid', label: 'Híbrido' },
  { value: 'onsite', label: 'Presencial' },
];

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

function extractFieldErrors(payload: unknown): FieldErrors | null {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) {
    return null;
  }

  const error = (payload as Partial<ApiErrorBody>).error;
  if (!error || typeof error !== 'object' || !error.fieldErrors) {
    return null;
  }

  const entries = Object.entries(error.fieldErrors).filter(
    ([, value]) => typeof value === 'string' && value.trim().length > 0
  ) as [string, string][];

  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

function isValidOfferPayload(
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

export function OfferForm({
  mode,
  offerId,
  initialValues,
  onSuccess,
}: OfferFormProps) {
  const baseId = useId();
  const inFlight = useRef(false);

  const [values, setValues] = useState<OfferFormValues>(() =>
    initialValues
      ? { ...initialValues, requirements: [...initialValues.requirements] }
      : createEmptyOfferForm()
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<
    'idle' | 'submitting' | 'success' | 'error'
  >('idle');
  const [formError, setFormError] = useState<string | null>(null);

  const isSubmitting = status === 'submitting';

  function fieldId(field: string): string {
    if (field.startsWith('requirements.')) {
      const index = field.split('.')[1];
      return `${baseId}-req-${index}`;
    }

    return `${baseId}-${field}`;
  }

  function focusFirstError(nextErrors: FieldErrors): void {
    const first = getFirstOfferErrorField(nextErrors);
    if (!first) {
      return;
    }

    const element = document.getElementById(fieldId(first));
    if (element instanceof HTMLElement) {
      element.focus();
    }
  }

  function updateField<K extends keyof OfferFormValues>(
    field: K,
    value: OfferFormValues[K]
  ): void {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!(field in current)) {
        return current;
      }
      const next = { ...current };
      delete next[field as string];
      return next;
    });
    setFormError(null);
  }

  function updateRequirement(index: number, value: string): void {
    setValues((current) => {
      const requirements = [...current.requirements];
      requirements[index] = value;
      return { ...current, requirements };
    });
    setErrors((current) => {
      const key = `requirements.${index}`;
      if (!(key in current)) {
        return current;
      }
      const next = { ...current };
      delete next[key];
      return next;
    });
    setFormError(null);
  }

  function addRequirement(): void {
    setValues((current) =>
      current.requirements.length >= 10
        ? current
        : { ...current, requirements: [...current.requirements, ''] }
    );
  }

  function removeRequirement(index: number): void {
    setValues((current) =>
      current.requirements.length <= 1
        ? current
        : {
            ...current,
            requirements: current.requirements.filter(
              (_item, itemIndex) => itemIndex !== index
            ),
          }
    );
    setErrors((current) => {
      const next: FieldErrors = {};
      for (const [key, value] of Object.entries(current)) {
        if (!key.startsWith('requirements.')) {
          next[key] = value;
        }
      }
      return next;
    });
  }

  async function handleSubmit(
    event: TargetedEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    if (inFlight.current) {
      return;
    }

    const nextErrors = validateOfferForm(values);
    if (hasOfferFormErrors(nextErrors)) {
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

    const endpoint =
      mode === 'create' ? '/api/offers' : `/api/offers/${offerId}`;
    const method = mode === 'create' ? 'POST' : 'PATCH';
    const fallbackMessage =
      mode === 'create'
        ? 'No se pudo publicar la oferta.'
        : 'No se pudieron guardar los cambios.';

    try {
      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(buildOfferPayload(values)),
      });
      const payload = await parseJsonSafely(response);

      if (!response.ok) {
        const fieldErrors = extractFieldErrors(payload);
        if (fieldErrors) {
          setErrors(fieldErrors);
          focusFirstError(fieldErrors);
        }
        setFormError(extractErrorMessage(payload, fallbackMessage));
        setStatus('error');
        return;
      }

      if (!isValidOfferPayload(payload)) {
        setFormError('La respuesta del servidor no es válida.');
        setStatus('error');
        return;
      }

      setStatus('success');
      if (onSuccess) {
        onSuccess(payload.data);
      } else {
        window.location.assign(`/ofertas/${payload.data.id}`);
      }
    } catch {
      setFormError(
        'No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.'
      );
      setStatus('error');
    } finally {
      inFlight.current = false;
    }
  }

  const submitLabel = mode === 'create' ? 'Publicar oferta' : 'Guardar cambios';
  const cancelHref =
    mode === 'edit' && offerId ? `/ofertas/${offerId}` : '/ofertas';

  return (
    <form
      class="surface-card p-5 sm:p-6"
      onSubmit={handleSubmit}
      noValidate
      aria-busy={isSubmitting ? 'true' : 'false'}
    >
      {status === 'success' && (
        <p
          role="status"
          class="mb-4 rounded-md border border-success-200 bg-success-50 px-3 py-2 text-sm font-medium text-success-700"
        >
          {mode === 'create'
            ? 'Oferta publicada. Redirigiendo…'
            : 'Cambios guardados. Redirigiendo…'}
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

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="sm:col-span-2">
          <label for={`${baseId}-title`} class="form-label">
            Título
          </label>
          <input
            id={`${baseId}-title`}
            name="title"
            type="text"
            value={values.title}
            onInput={(event) => updateField('title', event.currentTarget.value)}
            aria-invalid={errors.title ? 'true' : undefined}
            aria-describedby={
              errors.title ? `${baseId}-title-error` : undefined
            }
            class="form-control"
            disabled={isSubmitting}
            required
          />
          {errors.title && (
            <p
              id={`${baseId}-title-error`}
              role="alert"
              class="mt-1.5 text-sm font-medium text-danger-700"
            >
              {errors.title}
            </p>
          )}
        </div>

        <div>
          <label for={`${baseId}-company`} class="form-label">
            Empresa
          </label>
          <input
            id={`${baseId}-company`}
            name="company"
            type="text"
            value={values.company}
            onInput={(event) =>
              updateField('company', event.currentTarget.value)
            }
            aria-invalid={errors.company ? 'true' : undefined}
            aria-describedby={
              errors.company ? `${baseId}-company-error` : undefined
            }
            class="form-control"
            disabled={isSubmitting}
            required
          />
          {errors.company && (
            <p
              id={`${baseId}-company-error`}
              role="alert"
              class="mt-1.5 text-sm font-medium text-danger-700"
            >
              {errors.company}
            </p>
          )}
        </div>

        <div>
          <label for={`${baseId}-location`} class="form-label">
            Ubicación
          </label>
          <input
            id={`${baseId}-location`}
            name="location"
            type="text"
            value={values.location}
            onInput={(event) =>
              updateField('location', event.currentTarget.value)
            }
            aria-invalid={errors.location ? 'true' : undefined}
            aria-describedby={
              errors.location ? `${baseId}-location-error` : undefined
            }
            class="form-control"
            disabled={isSubmitting}
            required
          />
          {errors.location && (
            <p
              id={`${baseId}-location-error`}
              role="alert"
              class="mt-1.5 text-sm font-medium text-danger-700"
            >
              {errors.location}
            </p>
          )}
        </div>

        <div class="sm:col-span-2">
          <label for={`${baseId}-modality`} class="form-label">
            Modalidad
          </label>
          <select
            id={`${baseId}-modality`}
            name="modality"
            value={values.modality}
            onChange={(event) =>
              updateField(
                'modality',
                event.currentTarget.value as Modality | ''
              )
            }
            aria-invalid={errors.modality ? 'true' : undefined}
            aria-describedby={
              errors.modality ? `${baseId}-modality-error` : undefined
            }
            class="form-control"
            disabled={isSubmitting}
            required
          >
            {MODALITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.modality && (
            <p
              id={`${baseId}-modality-error`}
              role="alert"
              class="mt-1.5 text-sm font-medium text-danger-700"
            >
              {errors.modality}
            </p>
          )}
        </div>

        <div class="sm:col-span-2">
          <label for={`${baseId}-description`} class="form-label">
            Descripción
          </label>
          <textarea
            id={`${baseId}-description`}
            name="description"
            rows={6}
            value={values.description}
            onInput={(event) =>
              updateField('description', event.currentTarget.value)
            }
            aria-invalid={errors.description ? 'true' : undefined}
            aria-describedby={
              errors.description ? `${baseId}-description-error` : undefined
            }
            class="form-control"
            disabled={isSubmitting}
            required
          />
          {errors.description && (
            <p
              id={`${baseId}-description-error`}
              role="alert"
              class="mt-1.5 text-sm font-medium text-danger-700"
            >
              {errors.description}
            </p>
          )}
        </div>
      </div>

      <RequirementsField
        idPrefix={baseId}
        values={values.requirements}
        errors={errors}
        disabled={isSubmitting}
        onChange={updateRequirement}
        onAdd={addRequirement}
        onRemove={removeRequirement}
      />

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <button type="submit" class="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando…' : submitLabel}
        </button>
        <a href={cancelHref} class="btn btn-secondary">
          Cancelar
        </a>
      </div>
    </form>
  );
}

export default OfferForm;
