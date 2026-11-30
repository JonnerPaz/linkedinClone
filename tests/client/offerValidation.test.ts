import { describe, expect, it } from 'vitest';
import {
  buildOfferPayload,
  createEmptyOfferForm,
  getFirstOfferErrorField,
  hasOfferFormErrors,
  offerToFormValues,
  validateOfferForm,
  type OfferFormValues,
} from '../../src/lib/client/offerValidation';

const validForm: OfferFormValues = {
  title: 'Frontend Developer',
  company: 'Acme',
  location: 'Buenos Aires, Argentina',
  modality: 'hybrid',
  description:
    'Buscamos una persona para el equipo de producto y diseño con foco en accesibilidad.',
  requirements: ['TypeScript', 'Astro', '3 años de experiencia'],
};

describe('offerValidation (cliente)', () => {
  it('createEmptyOfferForm arranca con modalidad vacía y un requisito vacío', () => {
    const form = createEmptyOfferForm();

    expect(form.modality).toBe('');
    expect(form.requirements).toEqual(['']);
    expect(form.title).toBe('');
  });

  it('validateOfferForm devuelve errores por campo para un formulario vacío', () => {
    const errors = validateOfferForm(createEmptyOfferForm());

    expect(errors.title).toBeDefined();
    expect(errors.company).toBeDefined();
    expect(errors.location).toBeDefined();
    expect(errors.modality).toBeDefined();
    expect(errors.description).toBeDefined();
    expect(errors['requirements.0']).toBeDefined();
  });

  it('validateOfferForm acepta un formulario válido', () => {
    expect(hasOfferFormErrors(validateOfferForm(validForm))).toBe(false);
  });

  it('getFirstOfferErrorField devuelve la primera clave o null', () => {
    expect(getFirstOfferErrorField({ title: 'x', company: 'y' })).toBe('title');
    expect(getFirstOfferErrorField({})).toBeNull();
  });

  it('buildOfferPayload normaliza espacios internos y extremos', () => {
    const payload = buildOfferPayload({
      ...validForm,
      title: '  Frontend   Developer  ',
      requirements: ['  TypeScript  '],
    });

    expect(payload.title).toBe('Frontend Developer');
    expect(payload.requirements).toEqual(['TypeScript']);
    expect(payload.modality).toBe('hybrid');
  });

  it('offerToFormValues copia los valores y garantiza al menos un requisito', () => {
    expect(offerToFormValues(validForm)).toEqual({
      ...validForm,
      requirements: [...validForm.requirements],
    });

    expect(
      offerToFormValues({ ...validForm, requirements: [] }).requirements
    ).toEqual(['']);
  });
});
