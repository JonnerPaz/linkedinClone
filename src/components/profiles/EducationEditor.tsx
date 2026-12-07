import { useEffect, useRef } from 'preact/hooks';
import {
  emptyEducationRow,
  type EducationFormRow,
} from '../../lib/client/profileForm';
import {
  fieldDomId,
  type ProfileFormErrors,
} from '../../lib/client/profileValidation';
import { FormField } from './FormField';

export const MAX_EDUCATION = 10;

export interface EducationEditorProps {
  rows: EducationFormRow[];
  onChange: (rows: EducationFormRow[]) => void;
  /** Se invoca con la clave de error afectada (`education.0.degree`, `education`). */
  onClearError?: (key: string) => void;
  errors?: ProfileFormErrors;
  idPrefix?: string;
  disabled?: boolean;
}

export function EducationEditor({
  rows,
  onChange,
  onClearError,
  errors = {},
  idPrefix = 'perfil',
  disabled = false,
}: EducationEditorProps) {
  const focusTargetId = useRef<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focusTargetId.current) {
      document.getElementById(focusTargetId.current)?.focus();
      focusTargetId.current = null;
    }
  });

  const domId = (index: number, field: string) =>
    fieldDomId(idPrefix, `education.${index}.${field}`);

  function editField(
    index: number,
    field: keyof EducationFormRow,
    value: string
  ) {
    onChange(
      rows.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
    onClearError?.(`education.${index}.${field}`);
  }

  function addRow() {
    focusTargetId.current = domId(rows.length, 'institution');
    onChange([...rows, emptyEducationRow()]);
    onClearError?.('education');
  }

  function removeRow(index: number) {
    onChange(rows.filter((_, i) => i !== index));
    onClearError?.('education');
    focusTargetId.current = null;
    addButtonRef.current?.focus();
  }

  const listError = errors.education;
  const limitReached = rows.length >= MAX_EDUCATION;

  return (
    <div class="space-y-5">
      {listError && (
        <p role="alert" class="text-sm font-medium text-danger-700">
          {listError}
        </p>
      )}

      {rows.length === 0 && (
        <p class="text-sm text-ink-muted">Todavía no agregaste formación.</p>
      )}

      {rows.map((row, index) => (
        <fieldset
          key={row.id}
          class="space-y-4 rounded-lg border border-border-subtle p-4"
          disabled={disabled}
        >
          <legend class="px-1 text-sm font-semibold text-ink-primary">
            Formación {index + 1}
          </legend>

          <div class="grid gap-4 sm:grid-cols-2">
            <FormField
              id={domId(index, 'institution')}
              label="Institución"
              value={row.institution}
              onInput={(value) => editField(index, 'institution', value)}
              error={errors[`education.${index}.institution`]}
              required
              maxLength={80}
              autoComplete="organization"
            />
            <FormField
              id={domId(index, 'degree')}
              label="Título o curso"
              value={row.degree}
              onInput={(value) => editField(index, 'degree', value)}
              error={errors[`education.${index}.degree`]}
              required
              maxLength={80}
            />
            <FormField
              id={domId(index, 'startYear')}
              label="Año de inicio"
              value={row.startYear}
              onInput={(value) => editField(index, 'startYear', value)}
              error={errors[`education.${index}.startYear`]}
              required
              inputMode="numeric"
              maxLength={4}
              placeholder="AAAA"
            />
            <FormField
              id={domId(index, 'endYear')}
              label="Año de fin"
              value={row.endYear}
              onInput={(value) => editField(index, 'endYear', value)}
              error={errors[`education.${index}.endYear`]}
              inputMode="numeric"
              maxLength={4}
              placeholder="AAAA"
              hint="Déjalo vacío si todavía estás cursando."
            />
          </div>

          <div>
            <button
              type="button"
              class="btn btn-ghost text-danger-700"
              disabled={disabled}
              onClick={() => removeRow(index)}
            >
              Quitar formación {index + 1}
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
          Agregar formación
        </button>
        {limitReached && (
          <p class="mt-1.5 text-xs text-ink-muted">
            Alcanzaste el máximo de {MAX_EDUCATION} estudios.
          </p>
        )}
      </div>
    </div>
  );
}

export default EducationEditor;
