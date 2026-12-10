export type ISODateString = string; // "2026-11-21T15:30:00.000Z"
export type YearMonthString = string; // "2026-11"
export type UUID = string; // UUID o slug estable para datos demo

export type Modality = 'remote' | 'hybrid' | 'onsite';
export type OfferStatus = 'active' | 'withdrawn';
export type ApplicationStatus = 'confirmed';

export const MODALITY_LABELS: Record<Modality, string> = {
  remote: 'Remoto',
  hybrid: 'Híbrido',
  onsite: 'Presencial',
};

export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  active: 'Activa',
  withdrawn: 'Retirada',
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  confirmed: 'Confirmada',
};

export interface Experience {
  id: UUID;
  role: string;
  company: string;
  startDate: YearMonthString; // "YYYY-MM"
  endDate: YearMonthString | null; // null = actualidad
  description?: string;
}

export interface Education {
  id: UUID;
  degree: string;
  institution: string;
  startYear: number;
  endYear: number | null; // null = en curso
}

export interface UserProfile {
  id: UUID;
  name: string;
  headline: string;
  photoUrl: string | null;
  about: string;
  location: string;
  experience: Experience[];
  education: Education[];
  skills: string[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface UserSummary {
  id: UUID;
  name: string;
  headline: string;
  photoUrl: string | null;
}

export interface AuthCredential {
  userId: UUID;
  email: string;
  passwordHash: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface SessionRecord {
  tokenHash: string;
  userId: UUID;
  createdAt: ISODateString;
  expiresAt: ISODateString;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface JobOffer {
  id: UUID;
  ownerId: UUID;
  title: string;
  company: string;
  location: string;
  modality: Modality;
  description: string;
  requirements: string[];
  status: OfferStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface AttachmentMeta {
  id: UUID;
  name: string;
  size: number; // bytes
  type: string; // MIME
}

export interface Application {
  id: UUID;
  offerId: UUID;
  userId: UUID;
  message: string;
  attachment: AttachmentMeta;
  status: ApplicationStatus;
  createdAt: ISODateString;
}

/** Vista de lectura para /postulaciones: evita N+1 en la página. */
export interface ApplicationWithOffer extends Application {
  offer: Pick<JobOffer, 'id' | 'title' | 'company' | 'status'>;
}

export interface Database {
  version: number;
  users: UserProfile[];
  credentials: AuthCredential[];
  sessions: SessionRecord[];
  offers: JobOffer[];
  applications: Application[];
}

export interface ProfileUpdateInput {
  name: string;
  headline: string;
  photoUrl: string | null;
  about: string;
  location: string;
  experience: Experience[];
  education: Education[];
  skills: string[];
}

export interface OfferInput {
  title: string;
  company: string;
  location: string;
  modality: Modality;
  description: string;
  requirements: string[];
}

export interface ApplicationInput {
  offerId: UUID;
  message: string;
  attachment: AttachmentMeta;
}

export interface OfferFilters {
  q?: string;
  location?: string; // query param público: ubicacion
  modality?: Modality; // query param público: modalidad
  includeWithdrawn?: boolean; // por defecto false
}

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'OWN_OFFER'
  | 'NOT_FOUND'
  | 'DUPLICATE_APPLICATION'
  | 'OFFER_WITHDRAWN'
  | 'EMAIL_TAKEN'
  | 'VALIDATION_ERROR'
  | 'INTERNAL_ERROR';

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    fieldErrors?: Record<string, string>;
  };
}

export type ApiResponse<T> = { data: T } | ApiErrorBody;
