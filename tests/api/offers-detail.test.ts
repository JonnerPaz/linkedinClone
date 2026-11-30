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
import { DELETE, GET, PATCH } from '../../src/pages/api/offers/[id]';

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
    body?: string;
    user?: UserProfile | null;
    id?: string;
  } = {}
) {
  const headers = new Headers();
  if (options.body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  return createContext({
    request: new Request(
      `http://localhost/api/offers/${options.id ?? 'offer-001'}`,
      {
        method: options.method ?? 'GET',
        headers,
        body: options.body,
      }
    ),
    params: { id: options.id ?? 'offer-001' },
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

describe('/api/offers/[id]', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkedinclone-offer-'));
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

  describe('GET /api/offers/[id]', () => {
    it('devuelve la oferta existente', async () => {
      const response = await GET(createApiContext());
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.data.id).toBe('offer-001');
      expect(body.data.title).toContain('Frontend Developer');
    });

    it('devuelve 404 NOT_FOUND para un id inexistente', async () => {
      const response = await GET(createApiContext({ id: 'offer-inexistente' }));

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        error: {
          code: 'NOT_FOUND',
          message: expect.any(String),
        },
      });
    });

    it('devuelve 500 INTERNAL_ERROR si el repositorio falla', async () => {
      vi.spyOn(JsonRepository.prototype, 'getOffer').mockRejectedValueOnce(
        new Error('Fallo de lectura')
      );
      const response = await GET(createApiContext());

      expect(response.status).toBe(500);
    });
  });

  describe('PATCH /api/offers/[id]', () => {
    it('devuelve 401 UNAUTHORIZED sin sesión', async () => {
      const response = await PATCH(
        createApiContext({
          method: 'PATCH',
          body: JSON.stringify(VALID_OFFER),
        })
      );

      expect(response.status).toBe(401);
    });

    it('devuelve 422 cuando el JSON está malformado', async () => {
      const user = await seedUser('user-maria');
      const response = await PATCH(
        createApiContext({ method: 'PATCH', body: '{invalid', user })
      );
      const body = await response.json();

      expect(response.status).toBe(422);
      expect(body.error.fieldErrors.form).toBeDefined();
    });

    it('devuelve 422 cuando el cuerpo no es un objeto', async () => {
      const user = await seedUser('user-maria');
      const response = await PATCH(
        createApiContext({ method: 'PATCH', body: '[]', user })
      );
      const body = await response.json();

      expect(response.status).toBe(422);
      expect(body.error.fieldErrors.form).toBeDefined();
    });

    it('devuelve 422 con fieldErrors para un cuerpo inválido', async () => {
      const user = await seedUser('user-maria');
      const response = await PATCH(
        createApiContext({ method: 'PATCH', body: '{}', user })
      );
      const body = await response.json();

      expect(response.status).toBe(422);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.fieldErrors.title).toBeDefined();
    });

    it('devuelve 404 para un id inexistente', async () => {
      const user = await seedUser('user-maria');
      const response = await PATCH(
        createApiContext({
          method: 'PATCH',
          body: JSON.stringify(VALID_OFFER),
          user,
          id: 'offer-inexistente',
        })
      );

      expect(response.status).toBe(404);
    });

    it('devuelve 403 FORBIDDEN cuando el usuario no es propietario', async () => {
      const user = await seedUser('user-carlos');
      const response = await PATCH(
        createApiContext({
          method: 'PATCH',
          body: JSON.stringify(VALID_OFFER),
          user,
        })
      );
      const body = await response.json();

      expect(response.status).toBe(403);
      expect(body.error.code).toBe('FORBIDDEN');
    });

    it('actualiza la oferta cuando el usuario es propietario', async () => {
      const user = await seedUser('user-maria');
      const response = await PATCH(
        createApiContext({
          method: 'PATCH',
          body: JSON.stringify(VALID_OFFER),
          user,
        })
      );
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.data).toMatchObject({
        id: 'offer-001',
        ownerId: 'user-maria',
        title: VALID_OFFER.title,
        modality: 'remote',
        requirements: VALID_OFFER.requirements,
      });

      const persisted = await getRepository().getOffer('offer-001');
      expect(persisted?.title).toBe(VALID_OFFER.title);
    });

    it('devuelve 409 OFFER_WITHDRAWN al editar una oferta retirada', async () => {
      const user = await seedUser('user-maria');
      await getRepository().withdrawOffer('offer-002', user.id);

      const response = await PATCH(
        createApiContext({
          method: 'PATCH',
          body: JSON.stringify(VALID_OFFER),
          user,
          id: 'offer-002',
        })
      );
      const body = await response.json();

      expect(response.status).toBe(409);
      expect(body.error.code).toBe('OFFER_WITHDRAWN');
    });

    it('devuelve 500 INTERNAL_ERROR si el repositorio falla', async () => {
      const user = await seedUser('user-maria');
      vi.spyOn(JsonRepository.prototype, 'updateOffer').mockRejectedValueOnce(
        new Error('Fallo de escritura')
      );
      const response = await PATCH(
        createApiContext({
          method: 'PATCH',
          body: JSON.stringify(VALID_OFFER),
          user,
        })
      );

      expect(response.status).toBe(500);
    });
  });

  describe('DELETE /api/offers/[id]', () => {
    it('devuelve 401 UNAUTHORIZED sin sesión', async () => {
      const response = await DELETE(createApiContext({ method: 'DELETE' }));

      expect(response.status).toBe(401);
    });

    it('devuelve 404 para un id inexistente', async () => {
      const user = await seedUser('user-maria');
      const response = await DELETE(
        createApiContext({
          method: 'DELETE',
          user,
          id: 'offer-inexistente',
        })
      );

      expect(response.status).toBe(404);
    });

    it('devuelve 403 FORBIDDEN cuando el usuario no es propietario', async () => {
      const user = await seedUser('user-carlos');
      const response = await DELETE(
        createApiContext({ method: 'DELETE', user })
      );
      const body = await response.json();

      expect(response.status).toBe(403);
      expect(body.error.code).toBe('FORBIDDEN');
    });

    it('retira la oferta del propietario y la persiste', async () => {
      const user = await seedUser('user-maria');
      const response = await DELETE(
        createApiContext({ method: 'DELETE', user })
      );
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.data).toMatchObject({
        id: 'offer-001',
        status: 'withdrawn',
      });

      const persisted = await getRepository().getOffer('offer-001');
      expect(persisted?.status).toBe('withdrawn');
    });

    it('es idempotente al retirar dos veces', async () => {
      const user = await seedUser('user-maria');
      await DELETE(createApiContext({ method: 'DELETE', user }));
      const response = await DELETE(
        createApiContext({ method: 'DELETE', user })
      );
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.data.status).toBe('withdrawn');
    });

    it('devuelve 500 INTERNAL_ERROR si el repositorio falla', async () => {
      const user = await seedUser('user-maria');
      vi.spyOn(JsonRepository.prototype, 'withdrawOffer').mockRejectedValueOnce(
        new Error('Fallo de escritura')
      );
      const response = await DELETE(
        createApiContext({ method: 'DELETE', user })
      );

      expect(response.status).toBe(500);
    });
  });
});
