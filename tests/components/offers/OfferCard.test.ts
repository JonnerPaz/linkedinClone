import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import OfferCard from '../../../src/components/offers/OfferCard.astro';
import type { JobOffer } from '../../../src/lib/types';

const offer: JobOffer = {
  id: 'offer-001',
  ownerId: 'user-maria',
  title: 'Frontend Developer (Astro & TypeScript)',
  company: 'Solaris Tech',
  location: 'Buenos Aires, Argentina',
  modality: 'hybrid',
  description:
    'Buscamos una persona para el equipo de producto con foco en accesibilidad y rendimiento.',
  requirements: ['TypeScript', 'Astro'],
  status: 'active',
  createdAt: '2026-11-01T12:00:00.000Z',
  updatedAt: '2026-11-01T12:00:00.000Z',
};

describe('OfferCard.astro', () => {
  it('renderiza título, empresa, ubicación, modalidad, descripción y responsable', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(OfferCard, {
      props: { offer, ownerName: 'María Gómez' },
    });

    expect(html).toContain('<article');
    expect(html).toContain('Frontend Developer (Astro &amp; TypeScript)');
    expect(html).toContain('href="/ofertas/offer-001"');
    expect(html).toContain('Solaris Tech');
    expect(html).toContain('Buenos Aires, Argentina');
    expect(html).toContain('Híbrido');
    expect(html).toContain('Activa');
    expect(html).toContain('Responsable: María Gómez');
    expect(html).toContain('line-clamp-3');
    expect(html).toContain('Ver detalle');
  });

  it('omite el responsable cuando no se proporciona', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(OfferCard, {
      props: { offer },
    });

    expect(html).not.toContain('Responsable:');
  });

  it('muestra el estado retirada', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(OfferCard, {
      props: { offer: { ...offer, status: 'withdrawn' } },
    });

    expect(html).toContain('Retirada');
    expect(html).toContain('badge-neutral');
  });
});
