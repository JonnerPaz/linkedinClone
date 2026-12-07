import { useRef, useState } from 'preact/hooks';
import type { ProfileFormErrors } from '../../lib/client/profileValidation';

export const MAX_SKILLS = 20;
export const MAX_SKILL_LENGTH = 30;

export interface SkillsEditorProps {
  skills: string[];
  onChange: (skills: string[]) => void;
  errors?: ProfileFormErrors;
  idPrefix?: string;
  disabled?: boolean;
}

function normalizeSkill(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function validateNewSkill(
  value: string,
  current: string[]
): string | null {
  const skill = normalizeSkill(value);

  if (skill === '') {
    return 'Escribe una habilidad para agregarla.';
  }
  if (skill.length > MAX_SKILL_LENGTH) {
    return `Cada habilidad debe tener entre 1 y ${MAX_SKILL_LENGTH} caracteres.`;
  }
  if (current.length >= MAX_SKILLS) {
    return `Puedes cargar hasta ${MAX_SKILLS} habilidades.`;
  }
  if (current.some((item) => item.toLowerCase() === skill.toLowerCase())) {
    return 'Esta habilidad ya está en tu lista.';
  }
  return null;
}

export function SkillsEditor({
  skills,
  onChange,
  errors = {},
  idPrefix = 'perfil',
  disabled = false,
}: SkillsEditorProps) {
  const inputId = `${idPrefix}-skills`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);

  const serverMessages = Object.entries(errors)
    .filter(([key]) => key === 'skills' || key.startsWith('skills.'))
    .map(([key, message]) => {
      const index = Number(key.split('.')[1]);
      return Number.isInteger(index) && skills[index]
        ? `${skills[index]}: ${message}`
        : message;
    });

  const visibleError = draftError ?? serverMessages[0] ?? null;

  function addSkill() {
    const problem = validateNewSkill(draft, skills);
    if (problem) {
      setDraftError(problem);
      return;
    }

    onChange([...skills, normalizeSkill(draft)]);
    setDraft('');
    setDraftError(null);
    inputRef.current?.focus();
  }

  function removeSkill(index: number) {
    onChange(skills.filter((_, current) => current !== index));
    setDraftError(null);
    inputRef.current?.focus();
  }

  return (
    <div>
      <label for={inputId} class="form-label">
        Agregar habilidad
      </label>
      <div class="flex gap-2">
        <input
          ref={inputRef}
          id={inputId}
          name={inputId}
          type="text"
          value={draft}
          maxLength={MAX_SKILL_LENGTH + 10}
          disabled={disabled}
          autoComplete="off"
          class="form-control"
          aria-describedby={[hintId, visibleError ? errorId : null]
            .filter(Boolean)
            .join(' ')}
          aria-invalid={visibleError ? 'true' : undefined}
          onInput={(event) => {
            setDraft(event.currentTarget.value);
            setDraftError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              addSkill();
            }
          }}
        />
        <button
          type="button"
          class="btn btn-secondary shrink-0"
          disabled={disabled}
          onClick={addSkill}
        >
          Agregar
        </button>
      </div>

      <p id={hintId} class="mt-1.5 text-xs text-ink-muted">
        Presiona Enter o el botón Agregar. {skills.length} de {MAX_SKILLS}{' '}
        habilidades.
      </p>

      {visibleError && (
        <p
          id={errorId}
          role="alert"
          class="mt-1.5 text-sm font-medium text-danger-700"
        >
          {visibleError}
        </p>
      )}

      {skills.length === 0 ? (
        <p class="mt-4 text-sm text-ink-muted">
          Todavía no agregaste habilidades.
        </p>
      ) : (
        <ul aria-label="Habilidades cargadas" class="mt-4 flex flex-wrap gap-2">
          {skills.map((skill, index) => (
            <li
              key={`${skill}-${index}`}
              class="badge badge-neutral gap-1.5 pr-1"
            >
              <span>{skill}</span>
              <button
                type="button"
                disabled={disabled}
                aria-label={`Quitar habilidad ${skill}`}
                class="inline-flex h-5 w-5 items-center justify-center rounded-full text-ink-secondary hover:bg-surface-canvas hover:text-ink-primary"
                onClick={() => removeSkill(index)}
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default SkillsEditor;
