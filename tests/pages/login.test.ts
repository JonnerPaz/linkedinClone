import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getRepository } from '../../src/lib/server';
import LoginPage from '../../src/pages/login.astro';
import { createPageContainer, useTempSeed } from './helpers';

describe('Página /login (SSR)', () => {
  let cleanup: () => void;

  beforeEach(() => {
    ({ cleanup } = useTempSeed());
  });

  afterEach(() => {
    cleanup();
  });

  it('renderiza el formulario de inicio de sesión y el enlace a registro', async () => {
    const container = await createPageContainer();
    const html = await container.renderToString(LoginPage, {
      request: new Request('http://localhost/login'),
      locals: { user: null },
    });

    expect(html).toContain('Iniciar sesión');
    expect(html).toContain('aria-label="Formulario de inicio de sesión"');
    expect(html).toContain('type="email"');
    expect(html).toContain('autocomplete="current-password"');
    expect(html).toContain('href="/registro"');
  });

  it('redirige a la app si ya hay una sesión activa', async () => {
    const container = await createPageContainer();
    const user = (await getRepository().listUsers())[0];

    const response = await container.renderToResponse(LoginPage, {
      request: new Request('http://localhost/login'),
      locals: { user },
    });

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/app');
  });
});
