import type {
  ApplicationInput,
  AttachmentMeta,
  Education,
  Experience,
  Modality,
  OfferInput,
  ProfileUpdateInput,
} from '../types';

export const ALLOWED_FILE_EXTENSIONS = ['.pdf', '.doc', '.docx'] as const;

export const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const VALID_MODALITIES: ReadonlySet<Modality> = new Set([
  'remote',
  'hybrid',
  'onsite',
]);

const YEAR_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export type FieldErrors = Record<string, string>;

export function normalizeString(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeMultiline(value: string): string {
  return value
    .trim()
    .replace(/[^\S\r\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n');
}

export function hasFieldErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function isValidPhotoUrl(url: string): boolean {
  if (url.startsWith('/')) {
    return !url.startsWith('//') && url.length > 1;
  }

  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeProfileInput(
  input: ProfileUpdateInput
): ProfileUpdateInput {
  const rawPhoto =
    typeof input.photoUrl === 'string' ? normalizeString(input.photoUrl) : '';

  const experience: Experience[] = Array.isArray(input.experience)
    ? input.experience.map((item) => {
        const normalized: Experience = {
          id: typeof item.id === 'string' ? item.id.trim() : '',
          role: typeof item.role === 'string' ? normalizeString(item.role) : '',
          company:
            typeof item.company === 'string'
              ? normalizeString(item.company)
              : '',
          startDate:
            typeof item.startDate === 'string' ? item.startDate.trim() : '',
          endDate:
            typeof item.endDate === 'string' && item.endDate.trim() !== ''
              ? item.endDate.trim()
              : null,
        };

        if (typeof item.description === 'string') {
          const desc = normalizeMultiline(item.description);
          if (desc.length > 0) {
            normalized.description = desc;
          }
        }

        return normalized;
      })
    : [];

  const education: Education[] = Array.isArray(input.education)
    ? input.education.map((item) => ({
        id: typeof item.id === 'string' ? item.id.trim() : '',
        degree:
          typeof item.degree === 'string' ? normalizeString(item.degree) : '',
        institution:
          typeof item.institution === 'string'
            ? normalizeString(item.institution)
            : '',
        startYear: Number(item.startYear),
        endYear:
          item.endYear === null || item.endYear === undefined
            ? null
            : Number(item.endYear),
      }))
    : [];

  const skills: string[] = Array.isArray(input.skills)
    ? input.skills.map((skill) =>
        typeof skill === 'string' ? normalizeString(skill) : ''
      )
    : [];

  return {
    name: typeof input.name === 'string' ? normalizeString(input.name) : '',
    headline:
      typeof input.headline === 'string' ? normalizeString(input.headline) : '',
    photoUrl: rawPhoto === '' ? null : rawPhoto,
    about:
      typeof input.about === 'string' ? normalizeMultiline(input.about) : '',
    location:
      typeof input.location === 'string' ? normalizeString(input.location) : '',
    experience,
    education,
    skills,
  };
}

export function validateProfileInput(input: ProfileUpdateInput): FieldErrors {
  const normalized = normalizeProfileInput(input);
  const errors: FieldErrors = {};
  const maxYear = new Date().getUTCFullYear() + 5;

  if (normalized.name.length < 2 || normalized.name.length > 80) {
    errors.name = 'El nombre debe tener entre 2 y 80 caracteres.';
  }

  if (normalized.headline.length < 2 || normalized.headline.length > 120) {
    errors.headline = 'El titular debe tener entre 2 y 120 caracteres.';
  }

  if (normalized.photoUrl !== null && !isValidPhotoUrl(normalized.photoUrl)) {
    errors.photoUrl =
      'La foto debe ser una URL http(s) válida o una ruta local que comience con /.';
  }

  if (normalized.about.length > 2000) {
    errors.about = 'La presentación no puede superar los 2000 caracteres.';
  }

  if (normalized.location.length > 80) {
    errors.location = 'La ubicación no puede superar los 80 caracteres.';
  }

  if (!Array.isArray(input.experience)) {
    errors.experience = 'La experiencia debe ser una lista válida.';
  } else if (normalized.experience.length > 10) {
    errors.experience = 'Puedes cargar hasta 10 experiencias.';
  } else {
    normalized.experience.forEach((item, index) => {
      const prefix = `experience.${index}`;

      if (item.role.length < 2 || item.role.length > 80) {
        errors[`${prefix}.role`] =
          'El puesto debe tener entre 2 y 80 caracteres.';
      }

      if (item.company.length < 2 || item.company.length > 80) {
        errors[`${prefix}.company`] =
          'La empresa debe tener entre 2 y 80 caracteres.';
      }

      const validStart = YEAR_MONTH_PATTERN.test(item.startDate);
      if (!validStart) {
        errors[`${prefix}.startDate`] =
          'La fecha de inicio debe tener el formato AAAA-MM.';
      }

      if (item.endDate !== null) {
        const validEnd = YEAR_MONTH_PATTERN.test(item.endDate);
        if (!validEnd) {
          errors[`${prefix}.endDate`] =
            'La fecha de fin debe tener el formato AAAA-MM.';
        } else if (validStart && item.endDate < item.startDate) {
          errors[`${prefix}.endDate`] =
            'La fecha de fin debe ser igual o posterior a la de inicio.';
        }
      }

      if (item.description && item.description.length > 500) {
        errors[`${prefix}.description`] =
          'La descripción no puede superar los 500 caracteres.';
      }
    });
  }

  if (!Array.isArray(input.education)) {
    errors.education = 'La formación debe ser una lista válida.';
  } else if (normalized.education.length > 10) {
    errors.education = 'Puedes cargar hasta 10 estudios.';
  } else {
    normalized.education.forEach((item, index) => {
      const prefix = `education.${index}`;

      if (item.degree.length < 2 || item.degree.length > 80) {
        errors[`${prefix}.degree`] =
          'El título debe tener entre 2 y 80 caracteres.';
      }

      if (item.institution.length < 2 || item.institution.length > 80) {
        errors[`${prefix}.institution`] =
          'La institución debe tener entre 2 y 80 caracteres.';
      }

      const validStart =
        Number.isInteger(item.startYear) &&
        item.startYear >= 1950 &&
        item.startYear <= maxYear;
      if (!validStart) {
        errors[`${prefix}.startYear`] =
          `El año de inicio debe ser un entero entre 1950 y ${maxYear}.`;
      }

      if (item.endYear !== null) {
        const validEnd =
          Number.isInteger(item.endYear) && item.endYear <= maxYear;
        if (!validEnd) {
          errors[`${prefix}.endYear`] =
            `El año de fin debe ser un entero menor o igual a ${maxYear}.`;
        } else if (validStart && item.endYear < item.startYear) {
          errors[`${prefix}.endYear`] =
            'El año de fin debe ser mayor o igual al de inicio.';
        }
      }
    });
  }

  if (!Array.isArray(input.skills)) {
    errors.skills = 'Las habilidades deben ser una lista válida.';
  } else if (normalized.skills.length > 20) {
    errors.skills = 'Puedes cargar hasta 20 habilidades.';
  } else {
    const seen = new Set<string>();
    normalized.skills.forEach((skill, index) => {
      if (skill.length < 1 || skill.length > 30) {
        errors[`skills.${index}`] =
          'Cada habilidad debe tener entre 1 y 30 caracteres.';
        return;
      }

      const key = skill.toLowerCase();
      if (seen.has(key)) {
        errors[`skills.${index}`] = 'Esta habilidad está duplicada.';
      } else {
        seen.add(key);
      }
    });
  }

  return errors;
}

export function normalizeOfferInput(input: OfferInput): OfferInput {
  return {
    title: typeof input.title === 'string' ? normalizeString(input.title) : '',
    company:
      typeof input.company === 'string' ? normalizeString(input.company) : '',
    location:
      typeof input.location === 'string' ? normalizeString(input.location) : '',
    modality: input.modality,
    description:
      typeof input.description === 'string'
        ? normalizeMultiline(input.description)
        : '',
    requirements: Array.isArray(input.requirements)
      ? input.requirements.map((req) =>
          typeof req === 'string' ? normalizeString(req) : ''
        )
      : [],
  };
}

export function validateOfferInput(input: OfferInput): FieldErrors {
  const normalized = normalizeOfferInput(input);
  const errors: FieldErrors = {};

  if (normalized.title.length < 3 || normalized.title.length > 100) {
    errors.title = 'El título debe tener entre 3 y 100 caracteres.';
  }

  if (normalized.company.length < 2 || normalized.company.length > 80) {
    errors.company = 'La empresa debe tener entre 2 y 80 caracteres.';
  }

  if (normalized.location.length < 2 || normalized.location.length > 80) {
    errors.location = 'La ubicación debe tener entre 2 y 80 caracteres.';
  }

  if (!VALID_MODALITIES.has(normalized.modality)) {
    errors.modality = 'Selecciona una modalidad válida.';
  }

  if (
    normalized.description.length < 20 ||
    normalized.description.length > 2000
  ) {
    errors.description =
      'La descripción debe tener entre 20 y 2000 caracteres.';
  }

  if (
    !Array.isArray(input.requirements) ||
    normalized.requirements.length < 1 ||
    normalized.requirements.length > 10
  ) {
    errors.requirements = 'Agrega entre 1 y 10 requisitos.';
  } else {
    normalized.requirements.forEach((req, index) => {
      if (req.length < 3 || req.length > 200) {
        errors[`requirements.${index}`] =
          'Cada requisito debe tener entre 3 y 200 caracteres.';
      }
    });
  }

  return errors;
}

export function hasAllowedFileExtension(fileName: string): boolean {
  const lower = fileName.trim().toLowerCase();
  return ALLOWED_FILE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function validateAttachmentMeta(
  attachment: AttachmentMeta | null | undefined
): FieldErrors {
  const errors: FieldErrors = {};

  if (!attachment || typeof attachment !== 'object') {
    errors.attachment = 'Adjunta un archivo válido (PDF, DOC o DOCX).';
    return errors;
  }

  const id = typeof attachment.id === 'string' ? attachment.id.trim() : '';
  const name =
    typeof attachment.name === 'string' ? normalizeString(attachment.name) : '';
  const type =
    typeof attachment.type === 'string' ? attachment.type.trim() : '';
  const size = Number(attachment.size);

  if (id.length === 0) {
    errors['attachment.id'] = 'El identificador del archivo es obligatorio.';
  }

  if (name.length === 0) {
    errors['attachment.name'] = 'El nombre del archivo es obligatorio.';
  } else if (!hasAllowedFileExtension(name)) {
    errors['attachment.type'] =
      'El archivo debe tener extensión .pdf, .doc o .docx.';
  }

  if (
    type.length > 0 &&
    !(ALLOWED_FILE_TYPES as readonly string[]).includes(type)
  ) {
    errors['attachment.type'] =
      'Tipo de archivo no permitido. Solo se aceptan PDF, DOC o DOCX.';
  }

  if (!Number.isFinite(size) || size <= 0) {
    errors['attachment.size'] = 'El archivo no puede estar vacío.';
  } else if (size > MAX_FILE_SIZE) {
    errors['attachment.size'] = 'El archivo no puede superar los 5 MB.';
  }

  return errors;
}

export function normalizeApplicationInput(
  input: ApplicationInput
): ApplicationInput {
  return {
    offerId: typeof input.offerId === 'string' ? input.offerId.trim() : '',
    message:
      typeof input.message === 'string'
        ? normalizeMultiline(input.message)
        : '',
    attachment: input.attachment
      ? {
          id:
            typeof input.attachment.id === 'string'
              ? input.attachment.id.trim()
              : '',
          name:
            typeof input.attachment.name === 'string'
              ? normalizeString(input.attachment.name)
              : '',
          size: Number(input.attachment.size),
          type:
            typeof input.attachment.type === 'string'
              ? input.attachment.type.trim()
              : '',
        }
      : input.attachment,
  };
}

export function validateApplicationInput(input: ApplicationInput): FieldErrors {
  const normalized = normalizeApplicationInput(input);
  const errors: FieldErrors = {};

  if (normalized.offerId.length === 0) {
    errors.offerId = 'La oferta es obligatoria.';
  }

  if (normalized.message.length < 10 || normalized.message.length > 1000) {
    errors.message = 'El mensaje debe tener entre 10 y 1000 caracteres.';
  }

  Object.assign(errors, validateAttachmentMeta(normalized.attachment));

  return errors;
}

export function validateSessionInput(input: { userId?: unknown }): FieldErrors {
  const errors: FieldErrors = {};
  const userId =
    typeof input?.userId === 'string' ? normalizeString(input.userId) : '';

  if (userId.length === 0) {
    errors.userId = 'Selecciona un usuario válido.';
  }

  return errors;
}
