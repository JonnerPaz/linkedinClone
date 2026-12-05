import { describe, expect, it } from 'vitest';
import {
  buildApplicationPayload,
  createEmptyApplicationForm,
  getAttachmentError,
  getFirstApplicationErrorField,
  validateApplicationForm,
} from '../../src/lib/client/applicationValidation';

const ATTACHMENT = {
  id: 'att-1',
  name: 'cv.pdf',
  size: 2048,
  type: 'application/pdf',
};

describe('applicationValidation', () => {
  it('el formulario vacío falla en mensaje y archivo', () => {
    const errors = validateApplicationForm(
      'offer-001',
      createEmptyApplicationForm()
    );

    expect(errors.message).toBeTruthy();
    expect(getAttachmentError(errors)).toBeTruthy();
    expect(getFirstApplicationErrorField(errors)).toBe('message');
  });

  it('enfoca el archivo cuando solo falla el adjunto', () => {
    const errors = validateApplicationForm('offer-001', {
      message: 'Hola, me interesa mucho esta vacante.',
      attachment: null,
    });

    expect(errors.message).toBeUndefined();
    expect(getFirstApplicationErrorField(errors)).toBe('attachment');
  });

  it('acepta un formulario completo', () => {
    const errors = validateApplicationForm('offer-001', {
      message: 'Hola, me interesa mucho esta vacante.',
      attachment: ATTACHMENT,
    });

    expect(errors).toEqual({});
    expect(getFirstApplicationErrorField(errors)).toBeNull();
  });

  it('buildApplicationPayload normaliza el mensaje', () => {
    const payload = buildApplicationPayload('offer-001', {
      message: '  Hola,   me interesa   mucho  ',
      attachment: ATTACHMENT,
    });

    expect(payload.offerId).toBe('offer-001');
    expect(payload.message).toBe('Hola, me interesa mucho');
    expect(payload.attachment).toEqual(ATTACHMENT);
  });
});
