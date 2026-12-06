import { fieldDomId } from './profileValidation';

/**
 * Traduce una clave de error al id del control que debe recibir el foco.
 * Las habilidades comparten un único campo de entrada, y los errores de
 * lista completa (`experience`, `education`) no tienen un control propio.
 */
export function getErrorTargetId(key: string, prefix: string): string | null {
  if (key === 'experience' || key === 'education') {
    return null;
  }
  if (key === 'skills' || key.startsWith('skills.')) {
    return `${prefix}-skills`;
  }
  return fieldDomId(prefix, key);
}
