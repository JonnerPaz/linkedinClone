import { describe, expect, it } from 'vitest';
import { rankOffersForUser } from '../../src/lib/shared/offerRecommendations';
import type { JobOffer, UserProfile } from '../../src/lib/types';

const baseUser: UserProfile = {
  id: 'user-ana',
  name: 'Ana Torres',
  headline: 'Frontend Senior · TypeScript & Astro',
  photoUrl: null,
  about: 'Especialista SSR',
  location: 'Buenos Aires, Argentina',
  experience: [],
  education: [],
  skills: ['TypeScript', 'Astro', 'Accesibilidad'],
  createdAt: '2026-01-10T12:00:00.000Z',
  updatedAt: '2026-01-10T12:00:00.000Z',
};

const offers: JobOffer[] = [
  {
    id: 'offer-own',
    ownerId: 'user-ana',
    title: 'Frontend Astro Lead',
    company: 'Propia SA',
    location: 'Buenos Aires, Argentina',
    modality: 'remote',
    description: 'Oferta propia que debe excluirse',
    requirements: ['Astro', 'TypeScript'],
    status: 'active',
    createdAt: '2026-02-05T10:00:00.000Z',
    updatedAt: '2026-02-05T10:00:00.000Z',
  },
  {
    id: 'offer-withdrawn',
    ownerId: 'user-maria',
    title: 'Astro Engineer',
    company: 'Solaris Tech',
    location: 'Buenos Aires, Argentina',
    modality: 'hybrid',
    description: 'Oferta retirada',
    requirements: ['Astro'],
    status: 'withdrawn',
    createdAt: '2026-02-04T10:00:00.000Z',
    updatedAt: '2026-02-04T10:00:00.000Z',
  },
  {
    id: 'offer-low',
    ownerId: 'user-carlos',
    title: 'Backend Python',
    company: 'Horizonte Labs',
    location: 'Bogotá, Colombia',
    modality: 'onsite',
    description: 'Servicios en Python y Django',
    requirements: ['Python', 'PostgreSQL'],
    status: 'active',
    createdAt: '2026-02-03T10:00:00.000Z',
    updatedAt: '2026-02-03T10:00:00.000Z',
  },
  {
    id: 'offer-high',
    ownerId: 'user-maria',
    title: 'Frontend Developer (Astro & TypeScript)',
    company: 'Solaris Tech',
    location: 'Buenos Aires, Argentina',
    modality: 'hybrid',
    description: 'Construcción de interfaces con accesibilidad y Astro.',
    requirements: ['TypeScript', 'Astro'],
    status: 'active',
    createdAt: '2026-02-01T10:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
];

describe('rankOffersForUser', () => {
  it('excluye ofertas propias y retiradas y ordena por coincidencia de habilidades', () => {
    const ranked = rankOffersForUser(offers, baseUser, new Set(['offer-high']));

    expect(ranked.map((item) => item.offer.id)).toEqual([
      'offer-high',
      'offer-low',
    ]);
    expect(ranked[0].matchedSkills).toEqual([
      'TypeScript',
      'Astro',
      'Accesibilidad',
    ]);
    expect(ranked[0].sameLocation).toBe(true);
    expect(ranked[0].alreadyApplied).toBe(true);
    expect(ranked[1].alreadyApplied).toBe(false);
  });

  it('devuelve todas las ofertas activas cuando no hay sesión iniciada', () => {
    const ranked = rankOffersForUser(offers, null);

    expect(ranked.map((item) => item.offer.id)).toEqual([
      'offer-own',
      'offer-low',
      'offer-high',
    ]);
  });
});
