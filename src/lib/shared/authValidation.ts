import type { FieldErrors } from './validation';
import { normalizeString } from './validation';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
export const EMAIL_MAX_LENGTH = 254;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidEmail(value: string): boolean {
  return value.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(value);
}

export function validateLoginInput(input: {
  email?: unknown;
  password?: unknown;
}): FieldErrors {
  const errors: FieldErrors = {};
  const email =
    typeof input?.email === 'string' ? normalizeEmail(input.email) : '';
  const password = typeof input?.password === 'string' ? input.password : '';

  if (email.length === 0) {
    errors.email = 'Ingresa tu email.';
  } else if (!isValidEmail(email)) {
    errors.email = 'Ingresa un email válido.';
  }

  if (password.length === 0) {
    errors.password = 'Ingresa tu contraseña.';
  }

  return errors;
}

export function validateRegisterInput(input: {
  name?: unknown;
  email?: unknown;
  password?: unknown;
}): FieldErrors {
  const errors: FieldErrors = {};
  const name =
    typeof input?.name === 'string' ? normalizeString(input.name) : '';
  const email =
    typeof input?.email === 'string' ? normalizeEmail(input.email) : '';
  const password = typeof input?.password === 'string' ? input.password : '';

  if (name.length < 2 || name.length > 80) {
    errors.name = 'El nombre debe tener entre 2 y 80 caracteres.';
  }

  if (email.length === 0) {
    errors.email = 'Ingresa tu email.';
  } else if (!isValidEmail(email)) {
    errors.email = 'Ingresa un email válido.';
  }

  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  } else if (password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `La contraseña no puede superar los ${PASSWORD_MAX_LENGTH} caracteres.`;
  }

  return errors;
}
