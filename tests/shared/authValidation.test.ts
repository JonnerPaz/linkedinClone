import { describe, expect, it } from 'vitest';
import {
  isValidEmail,
  normalizeEmail,
  validateLoginInput,
  validateRegisterInput,
} from '../../src/lib/shared/authValidation';
import { safeNextPath } from '../../src/lib/shared/redirect';

describe('Validación de autenticación', () => {
  it('normaliza emails y valida su formato', () => {
    expect(normalizeEmail('  ANA@ConectaPanas.DEV ')).toBe(
      'ana@conectapanas.dev'
    );
    expect(isValidEmail('ana@conectapanas.dev')).toBe(true);
    expect(isValidEmail('ana@localhost')).toBe(false);
    expect(isValidEmail('sin-arroba')).toBe(false);
  });

  it('valida el login', () => {
    expect(validateLoginInput({ email: '', password: '' })).toMatchObject({
      email: expect.any(String),
      password: expect.any(String),
    });
    expect(
      validateLoginInput({
        email: 'ana@conectapanas.dev',
        password: 'Demo1234!',
      })
    ).toEqual({});
  });

  it('valida el registro', () => {
    expect(
      validateRegisterInput({
        name: 'A',
        email: 'no-es-email',
        password: '123',
      })
    ).toMatchObject({
      name: expect.any(String),
      email: expect.any(String),
      password: expect.any(String),
    });

    expect(
      validateRegisterInput({
        name: 'Ana Torres',
        email: 'ana@conectapanas.dev',
        password: 'Demo1234!',
      })
    ).toEqual({});
  });
});

describe('safeNextPath', () => {
  it('acepta solo rutas internas', () => {
    expect(safeNextPath('/app')).toBe('/app');
    expect(safeNextPath('/ofertas?q=frontend#top')).toBe(
      '/ofertas?q=frontend#top'
    );
    expect(safeNextPath(undefined)).toBe('/app');
  });

  it('rechaza URLs externas y rutas ambiguas', () => {
    for (const value of [
      'https://evil.com',
      '//evil.com',
      '/\\evil.com',
      'app',
      '',
      '/app\nSet-Cookie: hack=1',
    ]) {
      expect(safeNextPath(value)).toBe('/app');
    }
  });
});
