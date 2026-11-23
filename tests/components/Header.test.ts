import preactRenderer from '@astrojs/preact/server.js';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import Header from '../../src/components/Header.astro';

const navLinks = [
  { href: '/', label: 'Inicio' },
  { href: '/perfiles', label: 'Perfiles' },
  { href: '/ofertas', label: 'Ofertas' },
  { href: '/postulaciones', label: 'Mis postulaciones' },
];

async function createHeaderContainer() {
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

describe('Header.astro', () => {
  it('renderiza la marca, el enlace a inicio y la navegación principal', async () => {
    const container = await createHeaderContainer();
    const html = await container.renderToString(Header, {
      props: {
        navLinks,
        isCurrentPath: () => false,
      },
    });

    expect(html).toContain('<header');
    expect(html).toContain('href="/"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('ConectaPanas');
    expect(html).toContain('aria-label="Navegación principal"');

    for (const link of navLinks) {
      expect(html).toContain(`href="${link.href}"`);
      expect(html).toContain(link.label);
    }
  });

  it('marca únicamente la ruta activa con aria-current="page" y estilos activos', async () => {
    const container = await createHeaderContainer();
    const isCurrentPath = vi.fn((href: string) => href === '/ofertas');

    const html = await container.renderToString(Header, {
      props: {
        navLinks,
        isCurrentPath,
      },
    });

    expect(isCurrentPath).toHaveBeenCalledTimes(navLinks.length);
    for (const link of navLinks) {
      expect(isCurrentPath).toHaveBeenCalledWith(link.href);
    }

    const activeMatches = html.match(/aria-current="page"/g) ?? [];
    expect(activeMatches).toHaveLength(1);
    expect(html).toMatch(
      /<a[^>]*href="\/ofertas"[^>]*aria-current="page"[^>]*>/
    );
    expect(html).toContain('bg-brand-50 font-semibold text-brand-700');
    expect(html).toContain('text-ink-secondary');
  });

  it('maneja una lista vacía de enlaces sin errores', async () => {
    const container = await createHeaderContainer();
    const html = await container.renderToString(Header, {
      props: {
        navLinks: [],
        isCurrentPath: () => false,
      },
    });

    expect(html).toContain('<header');
    expect(html).toContain('aria-label="Navegación principal"');
    expect(html).not.toContain('<li>');
  });

  it('permite reemplazar el contenido mediante el slot nombrado "header"', async () => {
    const container = await createHeaderContainer();
    const html = await container.renderToString(Header, {
      props: {
        navLinks,
        isCurrentPath: () => false,
      },
      slots: {
        header: '<header data-custom="true">Encabezado personalizado</header>',
      },
    });

    expect(html).toContain('Encabezado personalizado');
    expect(html).toContain('data-custom="true"');
    expect(html).not.toContain('Navegación principal');
  });

  it('muestra el estado sin sesión activa desde SSR cuando activeUser es null', async () => {
    const container = await createHeaderContainer();
    const html = await container.renderToString(Header, {
      props: {
        navLinks,
        isCurrentPath: () => false,
        activeUser: null,
        users: [
          {
            id: 'user-ana',
            name: 'Ana Torres',
            headline: 'Frontend Developer',
            photoUrl: null,
          },
        ],
      },
    });

    expect(html).toContain('aria-label="Selector de sesión"');
    expect(html).toContain('Sin sesión activa');
    expect(html).toContain('Ana Torres');
  });

  it('muestra el usuario activo en el HTML inicial de SSR cuando hay sesión', async () => {
    const container = await createHeaderContainer();
    const activeUser = {
      id: 'user-ana',
      name: 'Ana Torres',
      headline: 'Frontend Developer',
      photoUrl: null,
    };

    const html = await container.renderToString(Header, {
      props: {
        navLinks,
        isCurrentPath: () => false,
        activeUser,
        users: [activeUser],
      },
    });

    expect(html).toContain('Sesión activa: Ana Torres');
    expect(html).toContain('Cerrar sesión');
  });
});
