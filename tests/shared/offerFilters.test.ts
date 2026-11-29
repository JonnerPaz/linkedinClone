import { describe, expect, it } from 'vitest';
import {
  parseModality,
  parseOfferFilters,
} from '../../src/lib/shared/offerFilters';

describe('parseModality', () => {
  it('devuelve la modalidad normalizada cuando es válida', () => {
    expect(parseModality('remote')).toBe('remote');
    expect(parseModality(' HYBRID ')).toBe('hybrid');
  });

  it('devuelve undefined para valores vacíos o inválidos', () => {
    expect(parseModality(null)).toBeUndefined();
    expect(parseModality('')).toBeUndefined();
    expect(parseModality('presencial')).toBeUndefined();
  });
});

describe('parseOfferFilters', () => {
  it('devuelve un objeto vacío sin query params', () => {
    expect(parseOfferFilters(new URLSearchParams())).toEqual({});
  });

  it('mapea q, ubicacion y modalidad a OfferFilters', () => {
    const filters = parseOfferFilters(
      new URLSearchParams('q=frontend&ubicacion=buenos&modalidad=hybrid')
    );

    expect(filters).toEqual({
      q: 'frontend',
      location: 'buenos',
      modality: 'hybrid',
    });
  });

  it('recorta espacios y omite valores vacíos', () => {
    const filters = parseOfferFilters(
      new URLSearchParams('q=%20%20&ubicacion=%20&modalidad=')
    );

    expect(filters).toEqual({});
  });

  it('ignora modalidades inválidas sin romper el resto de filtros', () => {
    const filters = parseOfferFilters(
      new URLSearchParams('q=astro&modalidad=presencial')
    );

    expect(filters).toEqual({ q: 'astro' });
  });
});
