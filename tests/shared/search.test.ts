import { describe, expect, it } from 'vitest';
import {
  buildOfferSearchText,
  normalizeSearchText,
} from '../../src/lib/shared/search';

describe('Helpers de búsqueda compartidos', () => {
  it('normaliza acentos, mayúsculas y espacios externos', () => {
    expect(normalizeSearchText('  Córdoba, ESPAÑA · Ágil  ')).toBe(
      'cordoba, espana · agil'
    );
  });

  it('construye texto de búsqueda combinando título, empresa, descripción y requisitos', () => {
    const result = buildOfferSearchText({
      title: 'Ingeniero/a Frontend',
      company: 'Solaris Tech',
      description: 'Trabajo con Astro y Accesibilidad.',
      requirements: ['TypeScript', 'WCAG'],
    });

    expect(result).toBe(
      'ingeniero/a frontend solaris tech trabajo con astro y accesibilidad. typescript wcag'
    );
  });
});
