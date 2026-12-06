import { describe, expect, it } from 'vitest';
import {
  createRowId,
  emptyEducationRow,
  emptyExperienceRow,
  formValuesToInput,
  hasUnsavedChanges,
  profileToFormValues,
} from '../../src/lib/client/profileForm';
import type { UserProfile } from '../../src/lib/types';

const profile: UserProfile = {
  id: 'user-ana',
  name: 'Ana Torres',
  headline: 'Frontend',
  photoUrl: null,
  about: 'Hola',
  location: 'Buenos Aires',
  experience: [
    {
      id: 'exp-1',
      role: 'Dev',
      company: 'Nube',
      startDate: '2023-03',
      endDate: null,
      description: 'Trabajo',
    },
    {
      id: 'exp-2',
      role: 'Jr',
      company: 'Delta',
      startDate: '2020-06',
      endDate: '2023-02',
    },
  ],
  education: [
    {
      id: 'edu-1',
      degree: 'Lic.',
      institution: 'UBA',
      startYear: 2016,
      endYear: null,
    },
  ],
  skills: ['TypeScript', 'Astro'],
  createdAt: '2026-01-10T12:00:00.000Z',
  updatedAt: '2026-01-10T12:00:00.000Z',
};

describe('profileForm', () => {
  it('createRowId genera ids distintos y no vacíos', () => {
    const a = createRowId();
    const b = createRowId();
    expect(a).not.toBe('');
    expect(a).not.toBe(b);
  });

  it('crea filas vacías con id único', () => {
    const exp = emptyExperienceRow();
    const edu = emptyEducationRow();
    expect(exp.id).not.toBe('');
    expect(exp.current).toBe(false);
    expect(exp.role).toBe('');
    expect(edu.id).not.toBe('');
    expect(edu.startYear).toBe('');
    expect(emptyExperienceRow().id).not.toBe(exp.id);
  });

  it('convierte un perfil en valores de formulario como strings', () => {
    const values = profileToFormValues(profile);

    expect(values.photoUrl).toBe('');
    expect(values.experience[0]).toMatchObject({
      id: 'exp-1',
      endDate: '',
      current: true,
      description: 'Trabajo',
    });
    expect(values.experience[1]).toMatchObject({
      endDate: '2023-02',
      current: false,
      description: '',
    });
    expect(values.education[0]).toMatchObject({
      startYear: '2016',
      endYear: '',
    });
    expect(values.skills).toEqual(['TypeScript', 'Astro']);
    expect(values.skills).not.toBe(profile.skills);
  });

  it('formValuesToInput revierte la conversión conservando el contrato', () => {
    const input = formValuesToInput(profileToFormValues(profile));

    expect(input.photoUrl).toBeNull();
    expect(input.experience[0].endDate).toBeNull();
    expect(input.experience[1].endDate).toBe('2023-02');
    expect(input.education[0]).toMatchObject({
      startYear: 2016,
      endYear: null,
    });
    expect(input.skills).toEqual(['TypeScript', 'Astro']);
  });

  it('endDate es null si la fila está marcada como actual', () => {
    const values = profileToFormValues(profile);
    values.experience[1].current = true;
    const input = formValuesToInput(values);
    expect(input.experience[1].endDate).toBeNull();
  });

  it('startYear no numérico produce NaN para que la validación falle', () => {
    const values = profileToFormValues(profile);
    values.education[0].startYear = 'abc';
    const input = formValuesToInput(values);
    expect(Number.isNaN(input.education[0].startYear)).toBe(true);
  });

  it('hasUnsavedChanges detecta cambios en campos, filas y habilidades', () => {
    const initial = profileToFormValues(profile);

    expect(hasUnsavedChanges(initial, profileToFormValues(profile))).toBe(
      false
    );

    const renamed = profileToFormValues(profile);
    renamed.name = 'Otra persona';
    expect(hasUnsavedChanges(initial, renamed)).toBe(true);

    const withRow = profileToFormValues(profile);
    withRow.experience.push(emptyExperienceRow());
    expect(hasUnsavedChanges(initial, withRow)).toBe(true);

    const withSkill = profileToFormValues(profile);
    withSkill.skills.push('Nueva');
    expect(hasUnsavedChanges(initial, withSkill)).toBe(true);

    const toggled = profileToFormValues(profile);
    toggled.experience[0].current = false;
    expect(hasUnsavedChanges(initial, toggled)).toBe(true);
  });
});
