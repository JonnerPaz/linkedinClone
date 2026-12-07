import type { JobOffer, UserProfile } from '../types';

export interface RankedOffer {
  offer: JobOffer;
  score: number;
  matchedSkills: string[];
  sameLocation: boolean;
  alreadyApplied: boolean;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function extractCityToken(location: string): string {
  const firstSegment = location.split(',')[0] ?? '';
  return normalizeText(firstSegment).trim();
}

export function rankOffersForUser(
  offers: JobOffer[],
  user: UserProfile | null,
  appliedOfferIds: ReadonlySet<string> = new Set()
): RankedOffer[] {
  const candidates = offers.filter(
    (offer) => offer.status === 'active' && (!user || offer.ownerId !== user.id)
  );

  const userCity = user ? extractCityToken(user.location) : '';
  const userSkills = user
    ? user.skills.map((skill) => skill.trim()).filter(Boolean)
    : [];

  return candidates
    .map((offer) => {
      const haystack = normalizeText(
        [offer.title, offer.description, ...offer.requirements].join(' ')
      );
      const matchedSkills = userSkills.filter((skill) => {
        const token = normalizeText(skill);
        return token.length > 0 && haystack.includes(token);
      });

      const offerLocation = normalizeText(offer.location);
      const sameLocation =
        Boolean(userCity) && offerLocation.includes(userCity);

      let score = matchedSkills.length * 3;
      if (sameLocation) {
        score += 2;
      }
      if (offer.modality === 'remote') {
        score += 1;
      }

      return {
        offer,
        score,
        matchedSkills,
        sameLocation,
        alreadyApplied: appliedOfferIds.has(offer.id),
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return b.offer.createdAt.localeCompare(a.offer.createdAt);
    });
}
