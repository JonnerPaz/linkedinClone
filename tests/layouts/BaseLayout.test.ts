import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import preactRenderer from '@astrojs/preact/server.js';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BaseLayout from '../../src/layouts/BaseLayout.astro';
import { closeRepository } from '../../src/lib/server';

const SEED_SOURCE = path.resolve(process.cwd(), 'data/seed.json');

async function createContainer() {
  const container = await AstroContainer.create();
  container.addServerRenderer({
    name: '@astrojs/preact',
    renderer: preactRenderer,
  });
  container.addClientRenderer({
    name: '@astrojs/preact',
    entrypoint: '@astrojs/preact/client.js',
  });
  return container;
}

describe('BaseLayout.astro', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'baselayout-test-'));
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

  it('renderiza estructura semántica, enlace de salto, título y contenido principal', async () => {
    const container = await createContainer();
    const html = await container.renderToString(BaseLayout, {
      props: { title: 'Ofertas' },
      slots: { default: '<p>Contenido de prueba</p>' },
      request: new Request('http://localhost/ofertas'),
      locals: { user: null },
    });

    expect(html).toContain('<html lang="es"');
    expect(html).toContain('<title>Ofertas · Plataforma Profesional</title>');
    expect(html).toContain('href="#contenido-principal"');
    expect(html).toContain('Saltar al contenido principal');
    expect(html).toContain('<header');
    expect(html).toContain('<main id="contenido-principal" tabindex="-1"');
    expect(html).toContain('<footer');
    expect(html).toContain('Contenido de prueba');
    expect(html).toMatch(
      /<a[^>]*href="\/ofertas"[^>]*aria-current="page"[^>]*>/
    );
  });

  it('permite ajustar containerSize y ocultar header/footer', async () => {
    const container = await createContainer();
    const html = await container.renderToString(BaseLayout, {
      props: {
        title: 'Compacto',
        containerSize: 'narrow',
        showHeader: false,
        showFooter: false,
      },
      slots: { default: '<p>Solo main</p>' },
      request: new Request('http://localhost/'),
      locals: { user: null },
    });

    expect(html).toContain('app-container-narrow');
    expect(html).not.toContain('<header');
    expect(html).not.toContain('<footer');
  });
});
