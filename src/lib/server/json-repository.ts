import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { getJsonDbPath, getSeedPath } from './config';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from './errors';
import type { Repository } from './repository';
import { loadSeed, validateDatabase } from './seed';
import {
  normalizeEmail,
  validateRegisterInput,
} from '../shared/authValidation';
import { buildOfferSearchText, normalizeSearchText } from '../shared/search';
import {
  hasFieldErrors,
  normalizeApplicationInput,
  normalizeOfferInput,
  normalizeProfileInput,
  normalizeString,
  validateApplicationInput,
  validateOfferInput,
  validateProfileInput,
} from '../shared/validation';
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
} from '../types';

export interface JsonRepositoryOptions {
  filePath?: string;
  seed?: Database;
  seedPath?: string;
}

function compareDesc(a: string, b: string): number {
  if (a === b) return 0;
  return a > b ? -1 : 1;
}

function compareAsc(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export class JsonRepository implements Repository {
  private readonly filePath: string;
  private readonly initialSeed?: Database;
  private readonly seedPath: string;
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(options: JsonRepositoryOptions = {}) {
    this.filePath = options.filePath ?? getJsonDbPath();
    this.initialSeed = options.seed;
    this.seedPath = options.seedPath ?? getSeedPath();
    this.ensureInitialized();
  }

  private ensureInitialized(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (!fs.existsSync(this.filePath)) {
      const seedData = this.initialSeed
        ? structuredClone(validateDatabase(this.initialSeed))
        : loadSeed(this.seedPath);
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(
        tmpPath,
        `${JSON.stringify(seedData, null, 2)}\n`,
        'utf-8'
      );
      fs.renameSync(tmpPath, this.filePath);
    }
  }

  private async readDatabase(): Promise<Database> {
    this.ensureInitialized();
    const raw = await fsPromises.readFile(this.filePath, 'utf-8');
    return validateDatabase(JSON.parse(raw));
  }

  private async writeDatabase(db: Database): Promise<void> {
    const dir = path.dirname(this.filePath);
    await fsPromises.mkdir(dir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    await fsPromises.writeFile(
      tmpPath,
      `${JSON.stringify(db, null, 2)}\n`,
      'utf-8'
    );
    await fsPromises.rename(tmpPath, this.filePath);
  }

  private enqueueWrite<T>(task: (db: Database) => Promise<T> | T): Promise<T> {
    const run = this.writeQueue.then(async () => {
      const db = await this.readDatabase();
      const result = await task(db);
      await this.writeDatabase(db);
      return result;
    });

    this.writeQueue = run.then(
      () => undefined,
      () => undefined
    );

    return run;
  }

  async listUsers(): Promise<UserProfile[]> {
    const db = await this.readDatabase();
    return structuredClone(
      [...db.users].sort((a, b) => {
        const byName = compareAsc(a.name.toLowerCase(), b.name.toLowerCase());
        return byName !== 0 ? byName : compareAsc(a.id, b.id);
      })
    );
  }

  async getUser(id: string): Promise<UserProfile | null> {
    const db = await this.readDatabase();
    const user = db.users.find((item) => item.id === id);
    return user ? structuredClone(user) : null;
  }

  async updateProfile(
    id: string,
    input: ProfileUpdateInput
  ): Promise<UserProfile> {
    const errors = validateProfileInput(input);
    if (hasFieldErrors(errors)) {
      throw new ValidationError(errors);
    }

    const normalized = normalizeProfileInput(input);

    return this.enqueueWrite((db) => {
      const index = db.users.findIndex((item) => item.id === id);
      if (index === -1) {
        throw new NotFoundError('Perfil no encontrado.');
      }

      const existing = db.users[index];
      const updated: UserProfile = {
        ...existing,
        name: normalized.name,
        headline: normalized.headline,
        photoUrl: normalized.photoUrl,
        about: normalized.about,
        location: normalized.location,
        experience: normalized.experience.map((item) => ({
          ...item,
          id: item.id || crypto.randomUUID(),
        })),
        education: normalized.education.map((item) => ({
          ...item,
          id: item.id || crypto.randomUUID(),
        })),
        skills: [...normalized.skills],
        updatedAt: new Date().toISOString(),
      };

      db.users[index] = updated;
      return structuredClone(updated);
    });
  }

  async findCredentialByEmail(email: string): Promise<AuthCredential | null> {
    const db = await this.readDatabase();
    const normalizedEmail = normalizeEmail(email);
    const credential = db.credentials.find(
      (item) => item.email === normalizedEmail
    );
    return credential ? structuredClone(credential) : null;
  }

  async createUserWithCredential(
    input: RegisterInput,
    passwordHash: string
  ): Promise<UserProfile> {
    const errors = validateRegisterInput(input);
    if (hasFieldErrors(errors)) {
      throw new ValidationError(errors);
    }

    const name = normalizeString(input.name);
    const email = normalizeEmail(input.email);

    return this.enqueueWrite((db) => {
      const emailTaken = db.credentials.some((item) => item.email === email);
      if (emailTaken) {
        throw new ConflictError(
          'Ya existe una cuenta con este email.',
          'EMAIL_TAKEN'
        );
      }

      const now = new Date().toISOString();
      const user: UserProfile = {
        id: crypto.randomUUID(),
        name,
        headline: 'Miembro de ConectaPanas',
        photoUrl: null,
        about: '',
        location: '',
        experience: [],
        education: [],
        skills: [],
        createdAt: now,
        updatedAt: now,
      };

      db.users.push(user);
      db.credentials.push({
        userId: user.id,
        email,
        passwordHash,
        createdAt: now,
        updatedAt: now,
      });

      return structuredClone(user);
    });
  }

  async createSession(session: SessionRecord): Promise<void> {
    await this.enqueueWrite((db) => {
      db.sessions = db.sessions.filter(
        (item) => item.tokenHash !== session.tokenHash
      );
      db.sessions.push({ ...session });
    });
  }

  async findSession(tokenHash: string): Promise<SessionRecord | null> {
    const db = await this.readDatabase();
    const session = db.sessions.find((item) => item.tokenHash === tokenHash);
    return session ? structuredClone(session) : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.enqueueWrite((db) => {
      db.sessions = db.sessions.filter((item) => item.tokenHash !== tokenHash);
    });
  }

  async deleteExpiredSessions(now: string): Promise<void> {
    await this.enqueueWrite((db) => {
      db.sessions = db.sessions.filter((item) => item.expiresAt > now);
    });
  }

  async listOffers(filters: OfferFilters = {}): Promise<JobOffer[]> {
    const db = await this.readDatabase();
    const query = filters.q ? normalizeSearchText(filters.q) : '';
    const locationQuery = filters.location
      ? normalizeSearchText(filters.location)
      : '';

    const filtered = db.offers.filter((offer) => {
      if (!filters.includeWithdrawn && offer.status !== 'active') {
        return false;
      }

      if (filters.modality && offer.modality !== filters.modality) {
        return false;
      }

      if (
        locationQuery.length > 0 &&
        !normalizeSearchText(offer.location).includes(locationQuery)
      ) {
        return false;
      }

      if (query.length > 0 && !buildOfferSearchText(offer).includes(query)) {
        return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      const byDate = compareDesc(a.createdAt, b.createdAt);
      return byDate !== 0 ? byDate : compareDesc(a.id, b.id);
    });

    return structuredClone(filtered);
  }

  async getOffer(id: string): Promise<JobOffer | null> {
    const db = await this.readDatabase();
    const offer = db.offers.find((item) => item.id === id);
    return offer ? structuredClone(offer) : null;
  }

  async createOffer(ownerId: string, input: OfferInput): Promise<JobOffer> {
    const errors = validateOfferInput(input);
    if (hasFieldErrors(errors)) {
      throw new ValidationError(errors);
    }

    const normalized = normalizeOfferInput(input);

    return this.enqueueWrite((db) => {
      const ownerExists = db.users.some((user) => user.id === ownerId);
      if (!ownerExists) {
        throw new NotFoundError('Usuario propietario no encontrado.');
      }

      const now = new Date().toISOString();
      const offer: JobOffer = {
        id: crypto.randomUUID(),
        ownerId,
        title: normalized.title,
        company: normalized.company,
        location: normalized.location,
        modality: normalized.modality,
        description: normalized.description,
        requirements: [...normalized.requirements],
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };

      db.offers.push(offer);
      return structuredClone(offer);
    });
  }

  async updateOffer(
    id: string,
    ownerId: string,
    input: OfferInput
  ): Promise<JobOffer> {
    const errors = validateOfferInput(input);
    if (hasFieldErrors(errors)) {
      throw new ValidationError(errors);
    }

    const normalized = normalizeOfferInput(input);

    return this.enqueueWrite((db) => {
      const index = db.offers.findIndex((item) => item.id === id);
      if (index === -1) {
        throw new NotFoundError('Oferta no encontrada.');
      }

      const existing = db.offers[index];
      if (existing.ownerId !== ownerId) {
        throw new ForbiddenError(
          'No tienes permiso para editar esta oferta.',
          'FORBIDDEN'
        );
      }

      if (existing.status === 'withdrawn') {
        throw new ConflictError(
          'No se puede editar una oferta retirada.',
          'OFFER_WITHDRAWN'
        );
      }

      const updated: JobOffer = {
        ...existing,
        title: normalized.title,
        company: normalized.company,
        location: normalized.location,
        modality: normalized.modality,
        description: normalized.description,
        requirements: [...normalized.requirements],
        updatedAt: new Date().toISOString(),
      };

      db.offers[index] = updated;
      return structuredClone(updated);
    });
  }

  async withdrawOffer(id: string, ownerId: string): Promise<JobOffer> {
    return this.enqueueWrite((db) => {
      const index = db.offers.findIndex((item) => item.id === id);
      if (index === -1) {
        throw new NotFoundError('Oferta no encontrada.');
      }

      const existing = db.offers[index];
      if (existing.ownerId !== ownerId) {
        throw new ForbiddenError(
          'No tienes permiso para retirar esta oferta.',
          'FORBIDDEN'
        );
      }

      if (existing.status === 'withdrawn') {
        return structuredClone(existing);
      }

      const updated: JobOffer = {
        ...existing,
        status: 'withdrawn',
        updatedAt: new Date().toISOString(),
      };

      db.offers[index] = updated;
      return structuredClone(updated);
    });
  }

  async listApplicationsByUser(
    userId: string
  ): Promise<ApplicationWithOffer[]> {
    const db = await this.readDatabase();
    const offerMap = new Map(db.offers.map((offer) => [offer.id, offer]));

    const result: ApplicationWithOffer[] = [];
    for (const app of db.applications) {
      if (app.userId !== userId) continue;
      const offer = offerMap.get(app.offerId);
      if (!offer) continue;

      result.push({
        ...app,
        offer: {
          id: offer.id,
          title: offer.title,
          company: offer.company,
          status: offer.status,
        },
      });
    }

    result.sort((a, b) => {
      const byDate = compareDesc(a.createdAt, b.createdAt);
      return byDate !== 0 ? byDate : compareDesc(a.id, b.id);
    });

    return structuredClone(result);
  }

  async findApplication(
    userId: string,
    offerId: string
  ): Promise<Application | null> {
    const db = await this.readDatabase();
    const found = db.applications.find(
      (item) => item.userId === userId && item.offerId === offerId
    );
    return found ? structuredClone(found) : null;
  }

  async createApplication(
    userId: string,
    input: ApplicationInput
  ): Promise<Application> {
    const errors = validateApplicationInput(input);
    if (hasFieldErrors(errors)) {
      throw new ValidationError(errors);
    }

    const normalized = normalizeApplicationInput(input);

    return this.enqueueWrite((db) => {
      const offer = db.offers.find((item) => item.id === normalized.offerId);
      if (!offer) {
        throw new NotFoundError('Oferta no encontrada.');
      }

      if (offer.status !== 'active') {
        throw new ConflictError(
          'No puedes postularte a una oferta retirada.',
          'OFFER_WITHDRAWN'
        );
      }

      if (offer.ownerId === userId) {
        throw new ForbiddenError(
          'No puedes postularte a tu propia oferta.',
          'OWN_OFFER'
        );
      }

      const duplicate = db.applications.some(
        (item) => item.userId === userId && item.offerId === normalized.offerId
      );
      if (duplicate) {
        throw new ConflictError(
          'Ya te postulaste a esta oferta.',
          'DUPLICATE_APPLICATION'
        );
      }

      const application: Application = {
        id: crypto.randomUUID(),
        offerId: normalized.offerId,
        userId,
        message: normalized.message,
        attachment: { ...normalized.attachment },
        status: 'confirmed',
        createdAt: new Date().toISOString(),
      };

      db.applications.push(application);
      return structuredClone(application);
    });
  }
}
