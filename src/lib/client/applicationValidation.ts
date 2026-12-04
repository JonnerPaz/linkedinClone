import {
  normalizeApplicationInput,
  validateApplicationInput,
  type FieldErrors,
} from '../shared/validation';
import type { ApplicationInput, AttachmentMeta } from '../types';

export const MAX_APPLICATION_MESSAGE_LENGTH = 1000;

export interface ApplicationFormValues {
  message: string;
  attachment: AttachmentMeta | null;
}

export function createEmptyApplicationForm(): ApplicationFormValues {
  return { message: '', attachment: null };
}

export function toApplicationInput(
  offerId: string,
  values: ApplicationFormValues
): ApplicationInput {
  return {
    offerId,
    message: values.message,
    attachment: values.attachment as AttachmentMeta,
  };
}

export function validateApplicationForm(
  offerId: string,
  values: ApplicationFormValues
): FieldErrors {
  return validateApplicationInput(toApplicationInput(offerId, values));
}

export function buildApplicationPayload(
  offerId: string,
  values: ApplicationFormValues
): ApplicationInput {
  return normalizeApplicationInput(toApplicationInput(offerId, values));
}

export function getAttachmentError(errors: FieldErrors): string | null {
  const key = Object.keys(errors).find(
    (field) => field === 'attachment' || field.startsWith('attachment.')
  );
  return key ? errors[key] : null;
}

export function getFirstApplicationErrorField(
  errors: FieldErrors
): 'message' | 'attachment' | null {
  if (errors.message) {
    return 'message';
  }

  return getAttachmentError(errors) ? 'attachment' : null;
}
