import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getRepository } from '../../src/lib/server';
import AppPage from '../../src/pages/app.astro';
import { createPageContainer, useTempSeed } from './helpers';

describe('Página /app (SSR)', () => {
  let cleanup: () => void;

  beforeEach(() => {
    ({ cleanup } = useTempSeed());
  });

  afterEach(() => {
    cleanup();
  });

  it('muestra selector rápido de perfil y ofertas activas cuando no hay sesión', async () => {
    const container = await createPageContainer();
    const html = await container.renderToString(AppPage, {
      locals: { user: null },
    });

    expect(html).toContain('Elige tu perfil para empezar');
    expect(html).toContain('Ofertas activas disponibles');
    expect(html).toContain('Ana Torres');
  });

  it('muestra el perfil activo y posibles ofertas personalizadas con sesión iniciada', async () => {
    const container = await createPageContainer();
    const user = (await getRepository().listUsers())[0];
    const html = await container.renderToString(AppPage, {
      locals: { user },
    });

    expect(html).toContain(user.name);
    expect(html).toContain('Posibles ofertas para vos');
    expect(html).toContain('Ver perfil completo');
    expect(html).toContain('Personas en la red');
  });
});
