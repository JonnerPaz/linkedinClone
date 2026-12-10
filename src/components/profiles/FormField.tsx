export interface FormFieldProps {
  id: string;
  label: string;
  value: string;
  onInput: (value: string) => void;
  error?: string;
  hint?: string;
  type?: 'text' | 'url' | 'month' | 'number' | 'email' | 'password';
  multiline?: boolean;
  rows?: number;
  required?: boolean;
  maxLength?: number;
  showCounter?: boolean;
  autoComplete?: string;
  placeholder?: string;
  disabled?: boolean;
  inputMode?: 'text' | 'numeric' | 'url';
  class?: string;
}

export function FormField({
  id,
  label,
  value,
  onInput,
  error,
  hint,
  type = 'text',
  multiline = false,
  rows = 4,
  required = false,
  maxLength,
  showCounter = false,
  autoComplete,
  placeholder,
  disabled = false,
  inputMode,
  class: className = '',
}: FormFieldProps) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const counterId = `${id}-counter`;
  const hasCounter = showCounter && maxLength !== undefined;
  const hasError = Boolean(error);
  const describedBy =
    [
      hint ? hintId : null,
      hasCounter ? counterId : null,
      hasError ? errorId : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  const commonProps = {
    id,
    name: id,
    value,
    disabled,
    maxLength,
    placeholder,
    autoComplete,
    'aria-required': required ? ('true' as const) : undefined,
    'aria-invalid': hasError ? ('true' as const) : undefined,
    'aria-describedby': describedBy,
    class: 'form-control',
  };

  return (
    <div class={className}>
      <label for={id} class="form-label">
        {label}
        {required && (
          <span aria-hidden="true" class="ml-0.5 text-danger-700">
            *
          </span>
        )}
      </label>

      {multiline ? (
        <textarea
          {...commonProps}
          rows={rows}
          onInput={(event) => onInput(event.currentTarget.value)}
        />
      ) : (
        <input
          {...commonProps}
          type={type as 'text'}
          inputMode={inputMode}
          onInput={(event) => onInput(event.currentTarget.value)}
        />
      )}

      {hint && (
        <p id={hintId} class="mt-1.5 text-xs text-ink-muted">
          {hint}
        </p>
      )}

      {hasCounter && (
        <p
          id={counterId}
          class={`mt-1 text-right text-xs ${
            value.length >= maxLength
              ? 'font-semibold text-danger-700'
              : 'text-ink-muted'
          }`}
        >
          {value.length} / {maxLength} caracteres
        </p>
      )}

      {hasError && (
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

export default FormField;
