import type { FieldErrors } from '../../lib/shared/validation';

export const MIN_OFFER_REQUIREMENTS = 1;
export const MAX_OFFER_REQUIREMENTS = 10;

export interface RequirementsFieldProps {
  idPrefix: string;
  values: string[];
  errors: FieldErrors;
  disabled?: boolean;
  onChange: (index: number, value: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}

export function RequirementsField({
  idPrefix,
  values,
  errors,
  disabled = false,
  onChange,
  onAdd,
  onRemove,
}: RequirementsFieldProps) {
  return (
    <fieldset class="mt-5" aria-describedby={`${idPrefix}-req-help`}>
      <legend class="form-label">Requisitos</legend>
      <p id={`${idPrefix}-req-help`} class="text-xs text-ink-muted">
        Agrega entre 1 y 10 requisitos. Cada uno debe tener al menos 3
        caracteres.
      </p>

      <ul class="mt-3 space-y-3">
        {values.map((value, index) => {
          const errorId = `${idPrefix}-req-${index}-error`;
          const error = errors[`requirements.${index}`];

          return (
            <li>
              <label for={`${idPrefix}-req-${index}`} class="form-label">
                Requisito {index + 1}
              </label>
              <div class="flex items-start gap-2">
                <input
                  id={`${idPrefix}-req-${index}`}
                  name={`requirements.${index}`}
                  type="text"
                  value={value}
                  onInput={(event) =>
                    onChange(index, event.currentTarget.value)
                  }
                  aria-invalid={error ? 'true' : undefined}
                  aria-describedby={error ? errorId : undefined}
                  class="form-control"
                  disabled={disabled}
                />
                <button
                  type="button"
                  class="btn btn-ghost shrink-0"
                  onClick={() => onRemove(index)}
                  disabled={disabled || values.length <= MIN_OFFER_REQUIREMENTS}
                  aria-label={`Quitar requisito ${index + 1}`}
                >
                  Quitar
                </button>
              </div>
              {error && (
                <p
                  id={errorId}
                  role="alert"
                  class="mt-1.5 text-sm font-medium text-danger-700"
                >
                  {error}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {errors.requirements && (
        <p role="alert" class="mt-2 text-sm font-medium text-danger-700">
          {errors.requirements}
        </p>
      )}

      <button
        type="button"
        class="btn btn-secondary mt-3"
        onClick={onAdd}
        disabled={disabled || values.length >= MAX_OFFER_REQUIREMENTS}
      >
        Agregar requisito
      </button>
    </fieldset>
  );
}

export default RequirementsField;
