import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getRepository } from '../../src/lib/server';
import RegisterPage from '../../src/pages/registro.astro';
import { createPageContainer, useTempSeed } from './helpers';

describe('Página /registro (SSR)', () => {
  let cleanup: () => void;

  beforeEach(() => {
    ({ cleanup } = useTempSeed());
  });

  afterEach(() => {
    cleanup();
  });

  it('renderiza el formulario de registro y el enlace a login', async () => {
    const container = await createPageContainer();
    const html = await container.renderToString(RegisterPage, {
      request: new Request('http://localhost/registro'),
      locals: { user: null },
    });

    expect(html).toContain('Crear cuenta');
    expect(html).toContain('aria-label="Formulario de registro"');
    expect(html).toContain('autocomplete="name"');
    expect(html).toContain('autocomplete="new-password"');
    expect(html).toContain('href="/login"');
  });

  it('redirige a la app si ya hay una sesión activa', async () => {
    const container = await createPageContainer();
    const user = (await getRepository().listUsers())[0];

    const response = await container.renderToResponse(RegisterPage, {
      request: new Request('http://localhost/registro'),
      locals: { user },
    });

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/app');
  });
});
