import { describe, expect, it } from 'vitest';
import { getErrorTargetId } from '../../src/lib/client/profileFocus';

describe('getErrorTargetId', () => {
  it('mapea campos simples y filas a ids de DOM', () => {
    expect(getErrorTargetId('name', 'perfil')).toBe('perfil-name');
    expect(getErrorTargetId('experience.2.startDate', 'perfil')).toBe(
      'perfil-experience-2-startDate'
    );
    expect(getErrorTargetId('education.0.degree', 'perfil')).toBe(
      'perfil-education-0-degree'
    );
  });

  it('envía todos los errores de habilidades al campo de entrada', () => {
    expect(getErrorTargetId('skills', 'perfil')).toBe('perfil-skills');
    expect(getErrorTargetId('skills.3', 'perfil')).toBe('perfil-skills');
  });

  it('devuelve null para errores de lista sin control propio', () => {
    expect(getErrorTargetId('experience', 'perfil')).toBeNull();
    expect(getErrorTargetId('education', 'perfil')).toBeNull();
  });
});
