import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { APIContext } from 'astro';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeRepository, getRepository } from '../../src/lib/server';
import type { UserProfile } from '../../src/lib/types';
import { GET, POST } from '../../src/pages/api/applications/index';

const SEED_SOURCE = path.resolve(process.cwd(), 'data/seed.json');

const ATTACHMENT = {
  id: 'att-test-001',
  name: 'cv-demo.pdf',
  size: 120_000,
  type: 'application/pdf',
};

const VALID_APPLICATION = {
  offerId: 'offer-002',
  message: 'Hola, me interesa mucho esta vacante y tengo la experiencia.',
  attachment: ATTACHMENT,
};

function createApiContext(
  options: { body?: string; user?: UserProfile | null } = {}
): APIContext {
  const headers = new Headers();
  if (options.body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  return {
    locals: { user: options.user ?? null },
    request: new Request('http://localhost/api/applications', {
      method: options.body === undefined ? 'GET' : 'POST',
      headers,
      body: options.body,
    }),
  } as unknown as APIContext;
}

async function seedUser(id: string): Promise<UserProfile> {
  const user = await getRepository().getUser(id);
  if (!user) {
    throw new Error(`Usuario seed no encontrado: ${id}`);
  }
  return user;
}

describe('/api/applications', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'linkedinclone-applications-')
    );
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

  describe('GET', () => {
    it('responde 401 sin sesión', async () => {
      const response = await GET(createApiContext());
      const body = await response.json();

      expect(response.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('lista solo las postulaciones del usuario activo con su oferta', async () => {
      const ana = await seedUser('user-ana');

      const response = await GET(createApiContext({ user: ana }));
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].userId).toBe('user-ana');
      expect(body.data[0].offer.id).toBe('offer-001');
    });
  });

  describe('POST', () => {
    it('responde 401 sin sesión', async () => {
      const response = await POST(
        createApiContext({ body: JSON.stringify(VALID_APPLICATION) })
      );
      const body = await response.json();

      expect(response.status).toBe(401);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('responde 422 con un JSON inválido', async () => {
      const luis = await seedUser('user-luis');

      const response = await POST(
        createApiContext({ user: luis, body: '{no-es-json' })
      );
      const body = await response.json();

      expect(response.status).toBe(422);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('responde 422 con errores por campo', async () => {
      const luis = await seedUser('user-luis');

      const response = await POST(
        createApiContext({
          user: luis,
          body: JSON.stringify({
            offerId: 'offer-002',
            message: 'corto',
            attachment: { ...ATTACHMENT, name: 'virus.exe', type: 'x/y' },
          }),
        })
      );
      const body = await response.json();

      expect(response.status).toBe(422);
      expect(body.error.fieldErrors.message).toBeTruthy();
      expect(body.error.fieldErrors['attachment.type']).toBeTruthy();
    });

    it('crea la postulación para el usuario activo (201)', async () => {
      const luis = await seedUser('user-luis');

      const response = await POST(
        createApiContext({
          user: luis,
          body: JSON.stringify(VALID_APPLICATION),
        })
      );
      const body = await response.json();

      expect(response.status).toBe(201);
      expect(body.data.userId).toBe('user-luis');
      expect(body.data.offerId).toBe('offer-002');
      expect(body.data.attachment).toEqual(ATTACHMENT);

      const saved = await getRepository().findApplication(
        'user-luis',
        'offer-002'
      );
      expect(saved?.id).toBe(body.data.id);
    });

    it('impide postulaciones duplicadas a la misma oferta (409)', async () => {
      const luis = await seedUser('user-luis');
      const request = () =>
        createApiContext({
          user: luis,
          body: JSON.stringify(VALID_APPLICATION),
        });

      const first = await POST(request());
      const second = await POST(request());
      const body = await second.json();

      expect(first.status).toBe(201);
      expect(second.status).toBe(409);
      expect(body.error.code).toBe('DUPLICATE_APPLICATION');
    });

    it('impide la auto-postulación (403)', async () => {
      const maria = await seedUser('user-maria');

      const response = await POST(
        createApiContext({
          user: maria,
          body: JSON.stringify(VALID_APPLICATION),
        })
      );
      const body = await response.json();

      expect(response.status).toBe(403);
      expect(body.error.code).toBe('OWN_OFFER');
    });

    it('impide postular a una oferta retirada (409)', async () => {
      const luis = await seedUser('user-luis');
      await getRepository().withdrawOffer('offer-002', 'user-maria');

      const response = await POST(
        createApiContext({
          user: luis,
          body: JSON.stringify(VALID_APPLICATION),
        })
      );
      const body = await response.json();

      expect(response.status).toBe(409);
      expect(body.error.code).toBe('OFFER_WITHDRAWN');
    });

    it('responde 404 si la oferta no existe', async () => {
      const luis = await seedUser('user-luis');

      const response = await POST(
        createApiContext({
          user: luis,
          body: JSON.stringify({ ...VALID_APPLICATION, offerId: 'no-existe' }),
        })
      );
      const body = await response.json();

      expect(response.status).toBe(404);
      expect(body.error.code).toBe('NOT_FOUND');
    });
  });
});
