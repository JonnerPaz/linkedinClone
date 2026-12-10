import type {
  Application,
  ApplicationInput,
  ApplicationWithOffer,
  AuthCredential,
  JobOffer,
  OfferFilters,
  OfferInput,
  ProfileUpdateInput,
  RegisterInput,
  SessionRecord,
  UserProfile,
} from '../types';

export interface Repository {
  // Perfiles
  listUsers(): Promise<UserProfile[]>;
  getUser(id: string): Promise<UserProfile | null>;
  updateProfile(id: string, input: ProfileUpdateInput): Promise<UserProfile>;

  // Autenticación
  findCredentialByEmail(email: string): Promise<AuthCredential | null>;
  createUserWithCredential(
    input: RegisterInput,
    passwordHash: string
  ): Promise<UserProfile>;
  createSession(session: SessionRecord): Promise<void>;
  findSession(tokenHash: string): Promise<SessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteExpiredSessions(now: string): Promise<void>;

  // Ofertas
  listOffers(filters?: OfferFilters): Promise<JobOffer[]>;
  getOffer(id: string): Promise<JobOffer | null>;
  createOffer(ownerId: string, input: OfferInput): Promise<JobOffer>;
  updateOffer(
    id: string,
    ownerId: string,
    input: OfferInput
  ): Promise<JobOffer>;
  withdrawOffer(id: string, ownerId: string): Promise<JobOffer>;

  // Postulaciones
  listApplicationsByUser(userId: string): Promise<ApplicationWithOffer[]>;
  findApplication(userId: string, offerId: string): Promise<Application | null>;
  createApplication(
    userId: string,
    input: ApplicationInput
  ): Promise<Application>;

  /** Libera recursos (SQLite). Opcional para JSON. */
  close?(): void;
}
