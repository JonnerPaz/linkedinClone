import type { JobOffer } from '../types';

/**
 * Normaliza texto para búsquedas insensibles a mayúsculas y tildes,
 * garantizando paridad exacta entre JsonRepository y SqliteRepository.
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Construye el texto indexable de una oferta (título, empresa, descripción y
 * requisitos) para búsquedas por subcadena.
 */
export function buildOfferSearchText(
  offer: Pick<JobOffer, 'title' | 'company' | 'description' | 'requirements'>
): string {
  return normalizeSearchText(
    [offer.title, offer.company, offer.description, ...offer.requirements].join(
      ' '
    )
  );
}
