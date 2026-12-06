import { useEffect, useRef } from 'preact/hooks';
import {
  emptyExperienceRow,
  type ExperienceFormRow,
} from '../../lib/client/profileForm';
import {
  fieldDomId,
  type ProfileFormErrors,
} from '../../lib/client/profileValidation';
import { FormField } from './FormField';

export const MAX_EXPERIENCE = 10;

export interface ExperienceEditorProps {
  rows: ExperienceFormRow[];
  onChange: (rows: ExperienceFormRow[]) => void;
  /** Se invoca con la clave de error afectada (`experience.0.role`, `experience`). */
  onClearError?: (key: string) => void;
  errors?: ProfileFormErrors;
  idPrefix?: string;
  disabled?: boolean;
}

export function ExperienceEditor({
  rows,
  onChange,
  onClearError,
  errors = {},
  idPrefix = 'perfil',
  disabled = false,
}: ExperienceEditorProps) {
  const focusTargetId = useRef<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focusTargetId.current) {
      document.getElementById(focusTargetId.current)?.focus();
      focusTargetId.current = null;
    }
  });

  const domId = (index: number, field: string) =>
    fieldDomId(idPrefix, `experience.${index}.${field}`);

  function updateRow(index: number, patch: Partial<ExperienceFormRow>) {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function editField(
    index: number,
    field: keyof ExperienceFormRow,
    value: string
  ) {
    updateRow(index, { [field]: value } as Partial<ExperienceFormRow>);
    onClearError?.(`experience.${index}.${field}`);
  }

  function toggleCurrent(index: number, current: boolean) {
    updateRow(index, { current });
    onClearError?.(`experience.${index}.endDate`);
  }

  function addRow() {
    const row = emptyExperienceRow();
    focusTargetId.current = domId(rows.length, 'role');
    onChange([...rows, row]);
    onClearError?.('experience');
  }

  function removeRow(index: number) {
    onChange(rows.filter((_, i) => i !== index));
    onClearError?.('experience');
    focusTargetId.current = null;
    addButtonRef.current?.focus();
  }

  const listError = errors.experience;
  const limitReached = rows.length >= MAX_EXPERIENCE;

  return (
    <div class="space-y-5">
      {listError && (
        <p role="alert" class="text-sm font-medium text-danger-700">
          {listError}
        </p>
      )}

      {rows.length === 0 && (
        <p class="text-sm text-ink-muted">
          Todavía no agregaste experiencia laboral.
        </p>
      )}

      {rows.map((row, index) => (
        <fieldset
          key={row.id}
          class="space-y-4 rounded-lg border border-border-subtle p-4"
          disabled={disabled}
        >
          <legend class="px-1 text-sm font-semibold text-ink-primary">
            Experiencia {index + 1}
          </legend>

          <div class="grid gap-4 sm:grid-cols-2">
            <FormField
              id={domId(index, 'role')}
              label="Puesto"
              value={row.role}
              onInput={(value) => editField(index, 'role', value)}
              error={errors[`experience.${index}.role`]}
              required
              maxLength={80}
            />
            <FormField
              id={domId(index, 'company')}
              label="Empresa"
              value={row.company}
              onInput={(value) => editField(index, 'company', value)}
              error={errors[`experience.${index}.company`]}
              required
              maxLength={80}
              autoComplete="organization"
            />
            <FormField
              id={domId(index, 'startDate')}
              label="Inicio"
              type="month"
              value={row.startDate}
              onInput={(value) => editField(index, 'startDate', value)}
              error={errors[`experience.${index}.startDate`]}
              required
              placeholder="AAAA-MM"
              hint="Formato AAAA-MM."
            />
            <FormField
              id={domId(index, 'endDate')}
              label="Fin"
              type="month"
              value={row.current ? '' : row.endDate}
              onInput={(value) => editField(index, 'endDate', value)}
              error={errors[`experience.${index}.endDate`]}
              disabled={row.current}
              placeholder="AAAA-MM"
              hint="Formato AAAA-MM."
            />
          </div>

          <div class="flex items-center gap-2">
            <input
              id={domId(index, 'current')}
              type="checkbox"
              checked={row.current}
              disabled={disabled}
              class="h-4 w-4 rounded border-border-strong"
              onChange={(event) =>
                toggleCurrent(index, event.currentTarget.checked)
              }
            />
            <label
              for={domId(index, 'current')}
              class="text-sm text-ink-primary"
            >
              Trabajo actualmente aquí
            </label>
          </div>

          <FormField
            id={domId(index, 'description')}
            label="Descripción"
            value={row.description}
            onInput={(value) => editField(index, 'description', value)}
            error={errors[`experience.${index}.description`]}
            multiline
            rows={3}
            maxLength={500}
            showCounter
          />

          <div>
            <button
              type="button"
              class="btn btn-ghost text-danger-700"
              disabled={disabled}
              onClick={() => removeRow(index)}
            >
              Quitar experiencia {index + 1}
            </button>
          </div>
        </fieldset>
      ))}

      <div>
        <button
          ref={addButtonRef}
          type="button"
          class="btn btn-secondary"
          disabled={disabled || limitReached}
          onClick={addRow}
        >
          Agregar experiencia
        </button>
        {limitReached && (
          <p class="mt-1.5 text-xs text-ink-muted">
            Alcanzaste el máximo de {MAX_EXPERIENCE} experiencias.
          </p>
        )}
      </div>
    </div>
  );
}

export default ExperienceEditor;
