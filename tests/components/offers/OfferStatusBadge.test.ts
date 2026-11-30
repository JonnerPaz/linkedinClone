import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import OfferStatusBadge from '../../../src/components/offers/OfferStatusBadge.astro';

describe('OfferStatusBadge.astro', () => {
  it('renderiza la etiqueta y variante de una oferta activa', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(OfferStatusBadge, {
      props: { status: 'active' },
    });

    expect(html).toContain('Activa');
    expect(html).toContain('badge-success');
  });

  it('renderiza la etiqueta y variante de una oferta retirada', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(OfferStatusBadge, {
      props: { status: 'withdrawn', class: 'extra' },
    });

    expect(html).toContain('Retirada');
    expect(html).toContain('badge-neutral');
    expect(html).toContain('extra');
  });
});
