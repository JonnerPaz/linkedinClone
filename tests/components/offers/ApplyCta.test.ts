import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ApplyCta from '../../../src/components/offers/ApplyCta.astro';
import type {
  Application,
  JobOffer,
  UserProfile,
} from '../../../src/lib/types';

const offer: JobOffer = {
  id: 'offer-001',
  ownerId: 'user-maria',
  title: 'Frontend Developer',
  company: 'Solaris Tech',
  location: 'Buenos Aires, Argentina',
  modality: 'hybrid',
  description: 'Descripción suficientemente larga para la oferta.',
  requirements: ['TypeScript'],
  status: 'active',
  createdAt: '2026-11-01T12:00:00.000Z',
  updatedAt: '2026-11-01T12:00:00.000Z',
};

const candidate: UserProfile = {
  id: 'user-ana',
  name: 'Ana Torres',
  headline: 'Frontend Developer',
  photoUrl: null,
  about: '',
  location: 'Buenos Aires',
  experience: [],
  education: [],
  skills: [],
  createdAt: '2026-11-01T12:00:00.000Z',
  updatedAt: '2026-11-01T12:00:00.000Z',
};

const application: Application = {
  id: 'app-001',
  offerId: offer.id,
  userId: candidate.id,
  message: 'Me interesa la propuesta.',
  attachment: {
    id: 'att-1',
    name: 'cv.pdf',
    size: 1024,
    type: 'application/pdf',
  },
  status: 'confirmed',
  createdAt: '2026-11-02T12:00:00.000Z',
};

async function render(props: {
  offer: JobOffer;
  user: UserProfile | null;
  application?: Application | null;
  class?: string;
}) {
  const container = await AstroContainer.create();
  return container.renderToString(ApplyCta, { props });
}

describe('ApplyCta.astro', () => {
  it('avisa que la oferta retirada no acepta postulaciones', async () => {
    const html = await render({
      offer: { ...offer, status: 'withdrawn' },
      user: candidate,
    });

    expect(html).toContain('Oferta retirada');
    expect(html).toContain('ya no acepta postulaciones');
  });

  it('pide iniciar sesión cuando no hay usuario activo', async () => {
    const html = await render({ offer, user: null });

    expect(html).toContain('Inicia sesión para postularte');
  });

  it('avisa cuando la oferta es del usuario activo', async () => {
    const html = await render({
      offer,
      user: { ...candidate, id: 'user-maria' },
    });

    expect(html).toContain('Esta es tu oferta');
    expect(html).toContain('No puedes postularte a una oferta propia');
  });

  it('avisa cuando ya existe una postulación', async () => {
    const html = await render({ offer, user: candidate, application });

    expect(html).toContain('Ya te postulaste');
  });

  it('muestra el placeholder de postulación cuando el usuario puede postularse', async () => {
    const html = await render({ offer, user: candidate });

    expect(html).toContain('Postulación disponible');
    expect(html).toContain('se integrará en esta sección');
  });

  it('renderiza el slot cuando el usuario puede postularse y se provee contenido', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ApplyCta, {
      props: { offer, user: candidate },
      slots: { default: '<button type="button">Postularme</button>' },
    });

    expect(html).toContain('Postularme');
    expect(html).not.toContain('se integrará en esta sección');
  });
});
