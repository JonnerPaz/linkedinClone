import type { Modality, OfferFilters } from '../types';

const MODALITIES: ReadonlySet<Modality> = new Set([
  'remote',
  'hybrid',
  'onsite',
]);

export function parseModality(
  value: string | null | undefined
): Modality | undefined {
  if (!value) {
    return undefined;
  }

  const normalized = value.trim().toLowerCase();
  return MODALITIES.has(normalized as Modality)
    ? (normalized as Modality)
    : undefined;
}

/**
 * Traduce los query params públicos (`q`, `ubicacion`, `modalidad`) a
 * `OfferFilters`. Los valores vacíos o inválidos se ignoran para no romper
 * enlaces ni formularios GET.
 */
export function parseOfferFilters(searchParams: URLSearchParams): OfferFilters {
  const q = (searchParams.get('q') ?? '').trim();
  const location = (searchParams.get('ubicacion') ?? '').trim();
  const modality = parseModality(searchParams.get('modalidad'));

  const filters: OfferFilters = {};
  if (q) {
    filters.q = q;
  }
  if (location) {
    filters.location = location;
  }
  if (modality) {
    filters.modality = modality;
  }

  return filters;
}
