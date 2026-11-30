import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createContext } from 'astro/middleware';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeRepository,
  getRepository,
  JsonRepository,
} from '../../src/lib/server';
import type { UserProfile } from '../../src/lib/types';
import { GET, POST } from '../../src/pages/api/offers/index';

const SEED_SOURCE = path.resolve(process.cwd(), 'data/seed.json');

const VALID_OFFER = {
  title: 'Backend Developer',
  company: 'Acme',
  location: 'Montevideo, Uruguay',
  modality: 'remote' as const,
  description:
    'Buscamos una persona para construir APIs robustas y escalables.',
  requirements: ['Node.js', 'SQL', '3 años de experiencia'],
};

function createApiContext(
  options: {
    method?: string;
    url?: string;
    body?: string;
    user?: UserProfile | null;
  } = {}
) {
  const headers = new Headers();
  if (options.body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  return createContext({
    request: new Request(options.url ?? 'http://localhost/api/offers', {
      method: options.method ?? 'GET',
      headers,
      body: options.body,
    }),
    defaultLocale: 'es',
    locals: { user: options.user ?? null },
  });
}

async function seedUser(id: string): Promise<UserProfile> {
  const user = await getRepository().getUser(id);
  if (!user) {
    throw new Error(`Usuario seed no encontrado: ${id}`);
  }
  return user;
}

describe('/api/offers (colección)', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkedinclone-offers-'));
    fs.copyFileSync(SEED_SOURCE, path.join(tempDir, 'seed.json'));
    vi.stubEnv('DATA_STORE', 'json');
    vi.stubEnv('DATA_DIR', tempDir);
    closeRepository();
  });

  afterEach(() => {
    closeRepository();
    vi.unstubAllEnvs();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  describe('GET /api/offers', () => {
    it('devuelve solo ofertas activas ordenadas por fecha descendente', async () => {
      const response = await GET(createApiContext());
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('application/json');
      expect(body.data).toHaveLength(7);

      for (const offer of body.data) {
        expect(offer.status).toBe('active');
      }

      const dates = body.data.map(
        (offer: { createdAt: string }) => offer.createdAt
      );
      expect([...dates].sort().reverse()).toEqual(dates);
    });

    it('filtra por texto con q', async () => {
      const response = await GET(
        createApiContext({ url: 'http://localhost/api/offers?q=frontend' })
      );
      const body = await response.json();
      const ids = body.data.map((offer: { id: string }) => offer.id);

      expect(ids).toContain('offer-001');
      expect(ids).toContain('offer-007');
      expect(ids).not.toContain('offer-004');
    });

    it('filtra por modalidad', async () => {
      const response = await GET(
        createApiContext({
          url: 'http://localhost/api/offers?modalidad=remote',
        })
      );
      const body = await response.json();

      expect(body.data).toHaveLength(3);
      for (const offer of body.data) {
        expect(offer.modality).toBe('remote');
      }
    });

    it('filtra por ubicación', async () => {
      const response = await GET(
        createApiContext({
          url: 'http://localhost/api/offers?ubicacion=buenos',
        })
      );
      const body = await response.json();

      expect(body.data).toHaveLength(2);
      for (const offer of body.data) {
        expect(offer.location).toContain('Buenos Aires');
      }
    });

    it('ignora una modalidad inválida sin romper el listado', async () => {
      const response = await GET(
        createApiContext({
          url: 'http://localhost/api/offers?modalidad=presencial',
        })
      );
      const body = await response.json();

      expect(body.data).toHaveLength(7);
    });

    it('devuelve lista vacía cuando no hay resultados', async () => {
      const response = await GET(
        createApiContext({ url: 'http://localhost/api/offers?q=zzzzz' })
      );
      const body = await response.json();

      expect(body.data).toEqual([]);
    });

    it('devuelve 500 INTERNAL_ERROR si el repositorio falla', async () => {
      vi.spyOn(JsonRepository.prototype, 'listOffers').mockRejectedValueOnce(
        new Error('Fallo de lectura')
      );
      const response = await GET(createApiContext());

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toEqual({
        error: {
          code: 'INTERNAL_ERROR',
          message: expect.any(String),
        },
      });
    });
  });

  describe('POST /api/offers', () => {
    it('devuelve 401 UNAUTHORIZED sin sesión', async () => {
      const response = await POST(
        createApiContext({
          method: 'POST',
          body: JSON.stringify(VALID_OFFER),
        })
      );

      expect(response.status).toBe(401);
      await expect(response.json()).resolves.toEqual({
        error: {
          code: 'UNAUTHORIZED',
          message: expect.any(String),
        },
      });
    });

    it('devuelve 422 con fieldErrors para un cuerpo inválido', async () => {
      const user = await seedUser('user-maria');
      const response = await POST(
        createApiContext({ method: 'POST', body: '{}', user })
      );
      const body = await response.json();

      expect(response.status).toBe(422);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.fieldErrors.title).toBeDefined();
      expect(body.error.fieldErrors.description).toBeDefined();
    });

    it('devuelve 422 cuando el JSON está malformado', async () => {
      const user = await seedUser('user-maria');
      const response = await POST(
        createApiContext({ method: 'POST', body: '{invalid-json', user })
      );
      const body = await response.json();

      expect(response.status).toBe(422);
      expect(body.error.fieldErrors.form).toBeDefined();
    });

    it('devuelve 422 cuando el cuerpo no es un objeto', async () => {
      const user = await seedUser('user-maria');
      const response = await POST(
        createApiContext({ method: 'POST', body: '[]', user })
      );
      const body = await response.json();

      expect(response.status).toBe(422);
      expect(body.error.fieldErrors.form).toBeDefined();
    });

    it('crea la oferta asociada al usuario activo y la persiste', async () => {
      const user = await seedUser('user-maria');
      const response = await POST(
        createApiContext({
          method: 'POST',
          body: JSON.stringify(VALID_OFFER),
          user,
        })
      );
      const body = await response.json();

      expect(response.status).toBe(201);
      expect(body.data).toMatchObject({
        ownerId: 'user-maria',
        title: VALID_OFFER.title,
        company: VALID_OFFER.company,
        modality: 'remote',
        status: 'active',
        requirements: VALID_OFFER.requirements,
      });
      expect(body.data.id).toBeTruthy();

      const listed = await getRepository().listOffers();
      expect(listed.some((offer) => offer.id === body.data.id)).toBe(true);
    });

    it('devuelve 500 INTERNAL_ERROR si el repositorio falla', async () => {
      const user = await seedUser('user-maria');
      vi.spyOn(JsonRepository.prototype, 'createOffer').mockRejectedValueOnce(
        new Error('Fallo de escritura')
      );
      const response = await POST(
        createApiContext({
          method: 'POST',
          body: JSON.stringify(VALID_OFFER),
          user,
        })
      );

      expect(response.status).toBe(500);
    });
  });
});
