import { describe, expect, it } from 'vitest';
import {
  emptyEducationRow,
  emptyExperienceRow,
  type ProfileFormValues,
} from '../../src/lib/client/profileForm';
import {
  fieldDomId,
  getFirstErrorKey,
  isProfileFormValid,
  omitErrorsFor,
  validateProfileForm,
} from '../../src/lib/client/profileValidation';

function validValues(): ProfileFormValues {
  return {
    name: 'Ana Torres',
    headline: 'Frontend Developer',
    photoUrl: '',
    about: 'Algo sobre mí',
    location: 'Buenos Aires',
    experience: [
      {
        ...emptyExperienceRow(),
        role: 'Dev',
        company: 'Nube',
        startDate: '2023-03',
        current: true,
      },
    ],
    education: [
      {
        ...emptyEducationRow(),
        degree: 'Lic.',
        institution: 'UBA',
        startYear: '2016',
        endYear: '2021',
      },
    ],
    skills: ['TypeScript'],
  };
}

describe('profileValidation', () => {
  it('acepta un formulario completo y válido', () => {
    expect(validateProfileForm(validValues())).toEqual({});
    expect(isProfileFormValid(validValues())).toBe(true);
  });

  it('reutiliza las reglas compartidas para campos simples', () => {
    const values = validValues();
    values.name = 'A';
    values.photoUrl = 'ftp://foto.png';
    const errors = validateProfileForm(values);

    expect(errors.name).toContain('entre 2 y 80');
    expect(errors.photoUrl).toContain('URL http(s)');
    expect(isProfileFormValid(values)).toBe(false);
  });

  it('exige fecha de fin cuando la experiencia no es actual', () => {
    const values = validValues();
    values.experience[0].current = false;
    values.experience[0].endDate = '';
    const errors = validateProfileForm(values);

    expect(errors['experience.0.endDate']).toContain('fecha de fin');
  });

  it('marca fechas de experiencia con formato inválido', () => {
    const values = validValues();
    values.experience[0].startDate = '2023/03';
    expect(validateProfileForm(values)['experience.0.startDate']).toContain(
      'AAAA-MM'
    );
  });

  it('marca año de inicio vacío en formación', () => {
    const values = validValues();
    values.education[0].startYear = '';
    expect(validateProfileForm(values)['education.0.startYear']).toBeDefined();
  });

  it('detecta habilidades duplicadas', () => {
    const values = validValues();
    values.skills = ['Astro', 'astro'];
    expect(validateProfileForm(values)['skills.1']).toContain('duplicada');
  });

  it('getFirstErrorKey respeta el orden visual del formulario', () => {
    expect(getFirstErrorKey({})).toBeNull();
    expect(
      getFirstErrorKey({
        'skills.0': 'x',
        'education.0.degree': 'x',
        'experience.1.role': 'x',
        'experience.0.company': 'x',
        about: 'x',
        name: 'x',
      })
    ).toBe('name');
    expect(
      getFirstErrorKey({
        'skills.0': 'x',
        'education.0.degree': 'x',
        'experience.1.role': 'x',
        'experience.0.company': 'x',
      })
    ).toBe('experience.0.company');
    expect(
      getFirstErrorKey({ 'skills.0': 'x', 'education.2.degree': 'x' })
    ).toBe('education.2.degree');
  });

  it('getFirstErrorKey sigue el orden visual de los campos dentro de una fila', () => {
    expect(
      getFirstErrorKey({
        'experience.0.startDate': 'x',
        'experience.0.company': 'x',
        'experience.0.role': 'x',
      })
    ).toBe('experience.0.role');
    expect(
      getFirstErrorKey({
        'experience.0.endDate': 'x',
        'experience.0.startDate': 'x',
      })
    ).toBe('experience.0.startDate');
    expect(
      getFirstErrorKey({
        'education.1.degree': 'x',
        'education.1.institution': 'x',
        'education.1.endYear': 'x',
      })
    ).toBe('education.1.institution');
  });

  it('fieldDomId reemplaza los puntos por guiones', () => {
    expect(fieldDomId('perfil', 'experience.0.role')).toBe(
      'perfil-experience-0-role'
    );
  });

  it('omitErrorsFor quita un campo y sus descendientes', () => {
    const errors = {
      name: 'a',
      'experience.0.role': 'b',
      'experience.0.company': 'c',
      'experience.1.role': 'd',
      experience: 'e',
    };
    expect(omitErrorsFor(errors, 'experience.0')).toEqual({
      name: 'a',
      'experience.1.role': 'd',
      experience: 'e',
    });
    expect(omitErrorsFor(errors, 'experience')).toEqual({ name: 'a' });
  });
});
