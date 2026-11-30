import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import OfferFilters from '../../../src/components/offers/OfferFilters.astro';

describe('OfferFilters.astro', () => {
  it('renderiza un formulario GET accesible con los valores actuales', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(OfferFilters, {
      props: {
        q: 'astro',
        location: 'Buenos Aires',
        modality: 'hybrid',
        resultCount: 3,
      },
    });

    expect(html).toContain('method="GET"');
    expect(html).toContain('action="/ofertas"');
    expect(html).toContain('role="search"');
    expect(html).toContain('for="filter-q"');
    expect(html).toContain('value="astro"');
    expect(html).toContain('value="Buenos Aires"');
    expect(html).toMatch(/value="hybrid"[^>]*selected/);
    expect(html).toContain('3 ofertas encontradas');
    expect(html).toContain('Limpiar filtros');
  });

  it('usa singular cuando hay una sola oferta', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(OfferFilters, {
      props: { resultCount: 1 },
    });

    expect(html).toContain('1 oferta encontrada');
  });

  it('no muestra contador cuando no se proporciona resultCount', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(OfferFilters, {
      props: {},
    });

    expect(html).not.toContain('ofertas encontradas');
    expect(html).not.toContain('oferta encontrada');
  });
});
