import { describe, expect, it } from 'vitest';
import {
  isValidPhotoUrl,
  normalizeProfileInput,
  validateApplicationInput,
  validateAttachmentMeta,
  validateOfferInput,
  validateProfileInput,
  validateSessionInput,
} from '../../src/lib/shared/validation';

describe('Validación compartida', () => {
  it('valida URLs de foto permitidas', () => {
    expect(isValidPhotoUrl('https://ejemplo.com/foto.png')).toBe(true);
    expect(isValidPhotoUrl('http://localhost:4321/avatar.jpg')).toBe(true);
    expect(isValidPhotoUrl('/images/avatar.png')).toBe(true);
    expect(isValidPhotoUrl('//cdn.ejemplo.com/a.png')).toBe(false);
    expect(isValidPhotoUrl('javascript:alert(1)')).toBe(false);
    expect(isValidPhotoUrl('/')).toBe(false);
  });

  it('normaliza y valida perfil incluyendo experiencia, educación y skills', () => {
    const normalized = normalizeProfileInput({
      name: '  Ana   Torres ',
      headline: ' Frontend   Dev ',
      photoUrl: '   ',
      about: 'Línea 1\n\n\n\nLínea 2',
      location: ' Buenos   Aires ',
      experience: [],
      education: [],
      skills: [' TypeScript '],
    });

    expect(normalized.name).toBe('Ana Torres');
    expect(normalized.photoUrl).toBeNull();
    expect(normalized.about).toBe('Línea 1\n\nLínea 2');

    const errors = validateProfileInput({
      name: 'A',
      headline: 'X',
      photoUrl: 'ftp://invalido',
      about: 'Ok',
      location: 'Ok',
      experience: [
        {
          id: '1',
          role: 'A',
          company: 'B',
          startDate: '2024-05',
          endDate: '2024-01',
        },
      ],
      education: [
        {
          id: '1',
          degree: 'A',
          institution: 'B',
          startYear: 2020,
          endYear: 2019,
        },
      ],
      skills: ['Astro', 'astro'],
    });

    expect(errors.name).toBeDefined();
    expect(errors.headline).toBeDefined();
    expect(errors.photoUrl).toBeDefined();
    expect(errors['experience.0.role']).toBeDefined();
    expect(errors['experience.0.endDate']).toBeDefined();
    expect(errors['education.0.degree']).toBeDefined();
    expect(errors['education.0.endYear']).toBeDefined();
    expect(errors['skills.1']).toBeDefined();
  });

  it('valida ofertas y requisitos', () => {
    const valid = validateOfferInput({
      title: 'Frontend Engineer',
      company: 'Acme',
      location: 'Remoto',
      modality: 'remote',
      description: 'Descripción válida de al menos veinte caracteres.',
      requirements: ['TypeScript'],
    });
    expect(valid).toEqual({});

    const invalid = validateOfferInput({
      title: 'Ab',
      company: 'A',
      location: 'B',
      modality: 'unknown' as 'remote',
      description: 'Corta',
      requirements: ['Ok'],
    });

    expect(invalid.title).toBeDefined();
    expect(invalid.company).toBeDefined();
    expect(invalid.location).toBeDefined();
    expect(invalid.modality).toBeDefined();
    expect(invalid.description).toBeDefined();
    expect(invalid['requirements.0']).toBeDefined();
  });

  it('valida postulaciones, adjuntos y sesión', () => {
    expect(validateSessionInput({ userId: '' }).userId).toBeDefined();
    expect(validateSessionInput({ userId: 'user-ana' })).toEqual({});

    const attErrors = validateAttachmentMeta({
      id: '',
      name: 'cv.exe',
      size: 0,
      type: 'application/x-msdownload',
    });
    expect(attErrors['attachment.id']).toBeDefined();
    expect(attErrors['attachment.type']).toBeDefined();
    expect(attErrors['attachment.size']).toBeDefined();

    const appErrors = validateApplicationInput({
      offerId: 'offer-001',
      message: 'Corto',
      attachment: {
        id: 'att-1',
        name: 'cv.pdf',
        size: 1024,
        type: 'application/pdf',
      },
    });
    expect(appErrors.message).toBeDefined();
    expect(appErrors['attachment.type']).toBeUndefined();
  });
});
