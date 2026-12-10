import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../src/lib/server/errors';
import type { Repository } from '../../src/lib/server/repository';
import type { Database } from '../../src/lib/types';

export function createContractSeed(): Database {
  return {
    version: 2,
    users: [
      {
        id: 'user-carlos',
        name: 'Carlos Paredes',
        headline: 'Tech Recruiter',
        photoUrl: null,
        about: 'Reclutamiento técnico.',
        location: 'Bogotá, Colombia',
        experience: [],
        education: [],
        skills: ['Recruiting'],
        createdAt: '2026-01-10T10:00:00.000Z',
        updatedAt: '2026-01-10T10:00:00.000Z',
      },
      {
        id: 'user-ana',
        name: 'Ana Torres',
        headline: 'Frontend Developer',
        photoUrl: null,
        about: 'Interfaces accesibles.',
        location: 'Buenos Aires, Argentina',
        experience: [
          {
            id: 'exp-1',
            role: 'Frontend Engineer',
            company: 'Nube Sur',
            startDate: '2023-01',
            endDate: null,
          },
        ],
        education: [
          {
            id: 'edu-1',
            degree: 'Sistemas',
            institution: 'UBA',
            startYear: 2016,
            endYear: 2021,
          },
        ],
        skills: ['TypeScript', 'Astro'],
        createdAt: '2026-01-09T10:00:00.000Z',
        updatedAt: '2026-01-09T10:00:00.000Z',
      },
    ],
    credentials: [
      {
        userId: 'user-ana',
        email: 'ana@conectapanas.dev',
        passwordHash: 'scrypt$16384$8$1$c2FsdA$aGFzaA',
        createdAt: '2026-01-09T10:00:00.000Z',
        updatedAt: '2026-01-09T10:00:00.000Z',
      },
    ],
    sessions: [],
    offers: [
      {
        id: 'offer-001',
        ownerId: 'user-carlos',
        title: 'Desarrollador Frontend SSR',
        company: 'Horizonte Labs',
        location: 'Bogotá, Colombia',
        modality: 'remote',
        description:
          'Buscamos especialista en Astro, TypeScript y accesibilidad.',
        requirements: ['TypeScript', 'Astro'],
        status: 'active',
        createdAt: '2026-02-01T10:00:00.000Z',
        updatedAt: '2026-02-01T10:00:00.000Z',
      },
      {
        id: 'offer-002',
        ownerId: 'user-carlos',
        title: 'Ingeniero Node.js',
        company: 'Horizonte Labs',
        location: 'Córdoba, Argentina',
        modality: 'hybrid',
        description:
          'Desarrollo de APIs REST y renderizado en servidor con Node.',
        requirements: ['Node.js'],
        status: 'active',
        createdAt: '2026-02-05T10:00:00.000Z',
        updatedAt: '2026-02-05T10:00:00.000Z',
      },
      {
        id: 'offer-003',
        ownerId: 'user-ana',
        title: 'Oferta Retirada Demo',
        company: 'Nube Sur',
        location: 'Buenos Aires, Argentina',
        modality: 'onsite',
        description:
          'Oferta cerrada para validar estado retirado en repositorio.',
        requirements: ['CSS'],
        status: 'withdrawn',
        createdAt: '2026-02-06T10:00:00.000Z',
        updatedAt: '2026-02-06T10:00:00.000Z',
      },
    ],
    applications: [],
  };
}

export function runRepositoryContractTests(
  name: string,
  createRepository: (seed: Database) => {
    repository: Repository;
    cleanup: () => void;
  }
): void {
  describe(`Contrato Repository (${name})`, () => {
    let repository: Repository;
    let cleanup: () => void;

    beforeEach(() => {
      const setup = createRepository(createContractSeed());
      repository = setup.repository;
      cleanup = setup.cleanup;
    });

    afterEach(() => {
      repository.close?.();
      cleanup();
    });

    it('listUsers ordena por nombre ascendente e incluye subentidades', async () => {
      const users = await repository.listUsers();
      expect(users.map((u) => u.id)).toEqual(['user-ana', 'user-carlos']);
      expect(users[0].experience).toHaveLength(1);
      expect(users[0].education).toHaveLength(1);
    });

    it('getUser devuelve null si no existe y el usuario si existe', async () => {
      expect(await repository.getUser('inexistente')).toBeNull();
      const ana = await repository.getUser('user-ana');
      expect(ana?.name).toBe('Ana Torres');
    });

    it('findCredentialByEmail normaliza el email y devuelve null si no existe', async () => {
      const credential = await repository.findCredentialByEmail(
        '  ANA@CONECTAPANAS.DEV '
      );
      expect(credential?.userId).toBe('user-ana');
      expect(
        await repository.findCredentialByEmail('nadie@demo.dev')
      ).toBeNull();
    });

    it('createUserWithCredential crea perfil y credencial y rechaza emails duplicados', async () => {
      const created = await repository.createUserWithCredential(
        {
          name: '  Persona   Nueva ',
          email: ' PERSONA@CONECTAPANAS.DEV ',
          password: 'Segura123!',
        },
        'hash-de-prueba'
      );

      expect(created.name).toBe('Persona Nueva');
      expect(created.headline).toBe('Miembro de ConectaPanas');
      expect(created.skills).toEqual([]);

      const credential = await repository.findCredentialByEmail(
        'persona@conectapanas.dev'
      );
      expect(credential?.userId).toBe(created.id);
      expect(credential?.passwordHash).toBe('hash-de-prueba');

      await expect(
        repository.createUserWithCredential(
          {
            name: 'Otra Persona',
            email: 'persona@conectapanas.dev',
            password: 'Segura123!',
          },
          'otro-hash'
        )
      ).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });
    });

    it('crea, busca, elimina y purga sesiones', async () => {
      const now = new Date('2026-03-01T10:00:00.000Z');
      const activeSession = {
        tokenHash: 'hash-activo',
        userId: 'user-ana',
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 60_000).toISOString(),
      };
      const expiredSession = {
        tokenHash: 'hash-vencido',
        userId: 'user-ana',
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() - 60_000).toISOString(),
      };

      await repository.createSession(activeSession);
      await repository.createSession(expiredSession);

      await expect(
        repository.findSession('hash-activo')
      ).resolves.toMatchObject({ userId: 'user-ana' });
      await expect(
        repository.findSession('hash-vencido')
      ).resolves.toMatchObject({ userId: 'user-ana' });

      await repository.deleteExpiredSessions(now.toISOString());
      await expect(repository.findSession('hash-vencido')).resolves.toBeNull();

      await repository.deleteSession('hash-activo');
      await expect(repository.findSession('hash-activo')).resolves.toBeNull();
    });

    it('updateProfile actualiza campos, preserva orden de listas y lanza NotFoundError si no existe', async () => {
      await expect(
        repository.updateProfile('inexistente', {
          name: 'Alguien',
          headline: 'Dev',
          photoUrl: null,
          about: '',
          location: '',
          experience: [],
          education: [],
          skills: [],
        })
      ).rejects.toBeInstanceOf(NotFoundError);

      const updated = await repository.updateProfile('user-ana', {
        name: 'Ana  Torres ',
        headline: 'Staff Frontend',
        photoUrl: '/avatar.png',
        about: 'Bio actualizada',
        location: 'Rosario, Argentina',
        experience: [
          {
            id: 'exp-1',
            role: 'Lead Frontend',
            company: 'Nube Sur',
            startDate: '2023-01',
            endDate: null,
          },
        ],
        education: [],
        skills: ['Astro', 'TypeScript'],
      });

      expect(updated.name).toBe('Ana Torres');
      expect(updated.photoUrl).toBe('/avatar.png');
      expect(updated.skills).toEqual(['Astro', 'TypeScript']);
      expect(updated.experience[0].id).toBe('exp-1');
    });

    it('listOffers filtra activas por defecto, ordena DESC y soporta q/location/modality', async () => {
      const active = await repository.listOffers();
      expect(active.map((o) => o.id)).toEqual(['offer-002', 'offer-001']);

      const all = await repository.listOffers({ includeWithdrawn: true });
      expect(all.map((o) => o.id)).toEqual([
        'offer-003',
        'offer-002',
        'offer-001',
      ]);

      const byText = await repository.listOffers({ q: 'accesibilidad' });
      expect(byText.map((o) => o.id)).toEqual(['offer-001']);

      const byLoc = await repository.listOffers({ location: 'cordoba' });
      expect(byLoc.map((o) => o.id)).toEqual(['offer-002']);

      const byMod = await repository.listOffers({ modality: 'remote' });
      expect(byMod.map((o) => o.id)).toEqual(['offer-001']);
    });

    it('createOffer, updateOffer y withdrawOffer respetan permisos y estado', async () => {
      const created = await repository.createOffer('user-ana', {
        title: 'UI Engineer',
        company: 'Nube Sur',
        location: 'Remoto',
        modality: 'remote',
        description:
          'Construcción de componentes accesibles con Astro y Tailwind.',
        requirements: ['HTML semántico', 'Tailwind CSS'],
      });
      expect(created.status).toBe('active');
      expect(created.ownerId).toBe('user-ana');

      await expect(
        repository.updateOffer(created.id, 'user-carlos', {
          title: 'Editada por otro',
          company: 'Empresa Demo',
          location: 'Remoto',
          modality: 'remote',
          description: 'Descripción suficientemente larga para validar.',
          requirements: ['Req 1'],
        })
      ).rejects.toBeInstanceOf(ForbiddenError);

      const withdrawn = await repository.withdrawOffer(created.id, 'user-ana');
      expect(withdrawn.status).toBe('withdrawn');

      // Idempotente
      const withdrawnAgain = await repository.withdrawOffer(
        created.id,
        'user-ana'
      );
      expect(withdrawnAgain.status).toBe('withdrawn');

      await expect(
        repository.updateOffer(created.id, 'user-ana', {
          title: 'Intento post retiro',
          company: 'Nube Sur',
          location: 'Remoto',
          modality: 'remote',
          description: 'Descripción suficientemente larga para validar.',
          requirements: ['Req 1'],
        })
      ).rejects.toBeInstanceOf(ConflictError);
    });

    it('createApplication valida oferta, retirada, propia, duplicada y lista con oferta', async () => {
      const attachment = {
        id: 'att-1',
        name: 'cv.pdf',
        size: 1024,
        type: 'application/pdf',
      };

      await expect(
        repository.createApplication('user-ana', {
          offerId: 'no-existe',
          message: 'Mensaje válido de más de diez caracteres.',
          attachment,
        })
      ).rejects.toBeInstanceOf(NotFoundError);

      await expect(
        repository.createApplication('user-carlos', {
          offerId: 'offer-003',
          message: 'Mensaje válido de más de diez caracteres.',
          attachment,
        })
      ).rejects.toMatchObject({ code: 'OFFER_WITHDRAWN' });

      await expect(
        repository.createApplication('user-carlos', {
          offerId: 'offer-001',
          message: 'Mensaje válido de más de diez caracteres.',
          attachment,
        })
      ).rejects.toMatchObject({ code: 'OWN_OFFER' });

      const app = await repository.createApplication('user-ana', {
        offerId: 'offer-001',
        message: 'Mensaje válido de más de diez caracteres.',
        attachment,
      });
      expect(app.status).toBe('confirmed');

      await expect(
        repository.createApplication('user-ana', {
          offerId: 'offer-001',
          message: 'Segundo intento duplicado a la misma oferta.',
          attachment,
        })
      ).rejects.toMatchObject({ code: 'DUPLICATE_APPLICATION' });

      const list = await repository.listApplicationsByUser('user-ana');
      expect(list).toHaveLength(1);
      expect(list[0].offer.title).toBe('Desarrollador Frontend SSR');

      expect(
        await repository.findApplication('user-ana', 'offer-001')
      ).not.toBeNull();
    });

    it('lanza ValidationError ante entradas inválidas', async () => {
      await expect(
        repository.createOffer('user-ana', {
          title: 'AB',
          company: 'Empresa Demo',
          location: 'Remoto',
          modality: 'remote',
          description: 'Corta',
          requirements: [],
        })
      ).rejects.toBeInstanceOf(ValidationError);
    });
  });
}
