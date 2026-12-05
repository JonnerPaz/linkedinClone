import {
  hasFieldErrors,
  validateProfileInput,
  type FieldErrors,
} from '../shared/validation';
import { formValuesToInput, type ProfileFormValues } from './profileForm';

export type ProfileFormErrors = FieldErrors;

const SECTION_ORDER = [
  'name',
  'headline',
  'photoUrl',
  'location',
  'about',
  'experience',
  'education',
  'skills',
] as const;

export function validateProfileForm(
  values: ProfileFormValues
): ProfileFormErrors {
  const errors = validateProfileInput(formValuesToInput(values));

  values.experience.forEach((row, index) => {
    const key = `experience.${index}.endDate`;
    if (!row.current && row.endDate.trim() === '' && !errors[key]) {
      errors[key] =
        'Indicá la fecha de fin o marcá que trabajás actualmente aquí.';
    }
  });

  return errors;
}

export function isProfileFormValid(values: ProfileFormValues): boolean {
  return !hasFieldErrors(validateProfileForm(values));
}

function sortWeight(key: string): [number, number, string] {
  const [section, rawIndex, field = ''] = key.split('.');
  const sectionWeight = SECTION_ORDER.indexOf(
    section as (typeof SECTION_ORDER)[number]
  );
  const index = rawIndex === undefined ? -1 : Number(rawIndex);
  return [
    sectionWeight === -1 ? SECTION_ORDER.length : sectionWeight,
    Number.isNaN(index) ? -1 : index,
    field,
  ];
}

/** Devuelve la clave de error que aparece primero en el formulario. */
export function getFirstErrorKey(errors: ProfileFormErrors): string | null {
  const keys = Object.keys(errors);
  if (keys.length === 0) {
    return null;
  }

  return keys.sort((a, b) => {
    const [sa, ia, fa] = sortWeight(a);
    const [sb, ib, fb] = sortWeight(b);
    return sa - sb || ia - ib || fa.localeCompare(fb);
  })[0];
}

/** Convierte una clave de error (`experience.0.role`) en un id de DOM estable. */
export function fieldDomId(prefix: string, key: string): string {
  return `${prefix}-${key.replace(/\./g, '-')}`;
}

/** Mantiene solo los errores de un campo o grupo (`experience.0`). */
export function omitErrorsFor(
  errors: ProfileFormErrors,
  keyPrefix: string
): ProfileFormErrors {
  const next: ProfileFormErrors = {};
  for (const [key, message] of Object.entries(errors)) {
    if (key !== keyPrefix && !key.startsWith(`${keyPrefix}.`)) {
      next[key] = message;
    }
  }
  return next;
}
