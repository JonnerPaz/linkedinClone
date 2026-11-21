import type {
  Application,
  ApplicationInput,
  ApplicationWithOffer,
  JobOffer,
  OfferFilters,
  OfferInput,
  ProfileUpdateInput,
  UserProfile,
} from '../types';

export interface Repository {
  // Perfiles
  listUsers(): Promise<UserProfile[]>;
  getUser(id: string): Promise<UserProfile | null>;
  updateProfile(id: string, input: ProfileUpdateInput): Promise<UserProfile>;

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
