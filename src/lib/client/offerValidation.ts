import {
  normalizeOfferInput,
  validateOfferInput,
  type FieldErrors,
} from '../shared/validation';
import type { JobOffer, Modality, OfferInput } from '../types';

export const MAX_OFFER_REQUIREMENTS = 10;

export interface OfferFormValues {
  title: string;
  company: string;
  location: string;
  modality: Modality | '';
  description: string;
  requirements: string[];
}

export function createEmptyOfferForm(): OfferFormValues {
  return {
    title: '',
    company: '',
    location: '',
    modality: '',
    description: '',
    requirements: [''],
  };
}

export function toOfferInput(values: OfferFormValues): OfferInput {
  return {
    title: values.title,
    company: values.company,
    location: values.location,
    modality: values.modality as Modality,
    description: values.description,
    requirements: values.requirements,
  };
}

export function validateOfferForm(values: OfferFormValues): FieldErrors {
  return validateOfferInput(toOfferInput(values));
}

export function buildOfferPayload(values: OfferFormValues): OfferInput {
  return normalizeOfferInput(toOfferInput(values));
}

export function offerToFormValues(
  offer: Pick<
    JobOffer,
    | 'title'
    | 'company'
    | 'location'
    | 'modality'
    | 'description'
    | 'requirements'
  >
): OfferFormValues {
  return {
    title: offer.title,
    company: offer.company,
    location: offer.location,
    modality: offer.modality,
    description: offer.description,
    requirements:
      offer.requirements.length > 0 ? [...offer.requirements] : [''],
  };
}

export function hasOfferFormErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function getFirstOfferErrorField(errors: FieldErrors): string | null {
  const [first] = Object.keys(errors);
  return first ?? null;
}
