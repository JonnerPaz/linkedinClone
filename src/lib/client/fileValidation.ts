import {
  ALLOWED_FILE_EXTENSIONS,
  validateAttachmentMeta,
} from '../shared/validation';

export const FILE_ACCEPT_ATTRIBUTE = ALLOWED_FILE_EXTENSIONS.join(',');

export const FILE_REQUIREMENTS_HINT = 'PDF, DOC o DOCX · máximo 5 MB';

export interface FileLike {
  name: string;
  size: number;
  type: string;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function getExtension(fileName: string): string {
  const lower = fileName.trim().toLowerCase();
  const dot = lower.lastIndexOf('.');
  return dot === -1 ? '' : lower.slice(dot);
}

export function resolveFileType(file: Pick<FileLike, 'name' | 'type'>): string {
  const reported = typeof file.type === 'string' ? file.type.trim() : '';
  if (reported.length > 0) {
    return reported;
  }

  return MIME_BY_EXTENSION[getExtension(file.name)] ?? '';
}

export function validateFile(file: FileLike | null | undefined): string | null {
  if (!file) {
    return 'Selecciona un archivo (PDF, DOC o DOCX).';
  }

  const errors = validateAttachmentMeta({
    id: 'pending',
    name: file.name,
    size: file.size,
    type: resolveFileType(file),
  });

  return (
    errors['attachment.name'] ??
    errors['attachment.type'] ??
    errors['attachment.size'] ??
    null
  );
}

export function isAllowedFile(file: FileLike | null | undefined): boolean {
  return validateFile(file) === null;
}

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = 1024 * 1024;

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }

  if (bytes < BYTES_PER_KB) {
    return `${Math.round(bytes)} B`;
  }

  const format = (value: number): string =>
    value.toFixed(1).replace(/\.0$/, '').replace('.', ',');

  if (bytes < BYTES_PER_MB) {
    return `${format(bytes / BYTES_PER_KB)} KB`;
  }

  return `${format(bytes / BYTES_PER_MB)} MB`;
}

export function formatFileName(name: string, maxLength = 40): string {
  const clean = typeof name === 'string' ? name.trim() : '';
  if (clean.length <= maxLength) {
    return clean;
  }

  const extension = getExtension(clean);
  const keep = Math.max(1, maxLength - extension.length - 1);
  return `${clean.slice(0, keep)}…${extension}`;
}

export function describeFile(file: FileLike): string {
  return `${formatFileName(file.name)} (${formatFileSize(file.size)})`;
}
