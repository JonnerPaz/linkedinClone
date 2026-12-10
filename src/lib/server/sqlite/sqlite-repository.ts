import type { Repository } from '../repository';
import type {
  Application,
  ApplicationInput,
  ApplicationWithOffer,
  AuthCredential,
  Database,
  JobOffer,
  OfferFilters,
  OfferInput,
  ProfileUpdateInput,
  RegisterInput,
  SessionRecord,
  UserProfile,
} from '../../types';

export interface SqliteRepositoryOptions {
  filePath?: string;
  seed?: Database;
  seedPath?: string;
}

/**
 * Stub de Fase 0 para mantener compilable el factory getRepository().
 * La implementación real sobre node:sqlite se ejecuta en la Fase 2.5
 * según PLAN_SQLITE.md.
 */
export class SqliteRepository implements Repository {
  constructor(_options: SqliteRepositoryOptions = {}) {
    throw new Error('SqliteRepository no implementado todavía');
  }

  listUsers(): Promise<UserProfile[]> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  getUser(_id: string): Promise<UserProfile | null> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  updateProfile(_id: string, _input: ProfileUpdateInput): Promise<UserProfile> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  findCredentialByEmail(_email: string): Promise<AuthCredential | null> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  createUserWithCredential(
    _input: RegisterInput,
    _passwordHash: string
  ): Promise<UserProfile> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  createSession(_session: SessionRecord): Promise<void> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  findSession(_tokenHash: string): Promise<SessionRecord | null> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  deleteSession(_tokenHash: string): Promise<void> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  deleteExpiredSessions(_now: string): Promise<void> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  listOffers(_filters?: OfferFilters): Promise<JobOffer[]> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  getOffer(_id: string): Promise<JobOffer | null> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  createOffer(_ownerId: string, _input: OfferInput): Promise<JobOffer> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  updateOffer(
    _id: string,
    _ownerId: string,
    _input: OfferInput
  ): Promise<JobOffer> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  withdrawOffer(_id: string, _ownerId: string): Promise<JobOffer> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  listApplicationsByUser(_userId: string): Promise<ApplicationWithOffer[]> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  findApplication(
    _userId: string,
    _offerId: string
  ): Promise<Application | null> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  createApplication(
    _userId: string,
    _input: ApplicationInput
  ): Promise<Application> {
    throw new Error('SqliteRepository no implementado todavía');
  }

  close(): void {
    // Sin recursos abiertos en el stub.
  }
}
