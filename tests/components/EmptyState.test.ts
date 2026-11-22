import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import EmptyState from '../../src/components/EmptyState.astro';

describe('EmptyState.astro', () => {
  it('renderiza título, descripción e icono decorativo por defecto', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(EmptyState, {
      props: {
        title: 'No hay resultados',
        description: 'Intentá con otros filtros de búsqueda.',
      },
    });

    expect(html).toContain('<section');
    expect(html).toContain('<h2');
    expect(html).toContain('No hay resultados');
    expect(html).toContain('Intentá con otros filtros de búsqueda.');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('<svg');
    expect(html).not.toContain('<a ');
  });

  it('renderiza el CTA cuando se proporcionan actionLabel y actionHref', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(EmptyState, {
      props: {
        title: 'Sin ofertas',
        actionLabel: 'Publicar oferta',
        actionHref: '/ofertas/nueva',
      },
    });

    expect(html).toMatch(
      /<a[^>]*href="\/ofertas\/nueva"[^>]*class="btn btn-primary"[^>]*>\s*Publicar oferta\s*<\/a>/
    );
  });

  it('omite el enlace CTA si falta actionHref o actionLabel', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(EmptyState, {
      props: {
        title: 'Sin datos',
        actionLabel: 'Acción incompleta',
      },
    });

    expect(html).not.toContain('Acción incompleta');
    expect(html).not.toContain('<a ');
  });

  it('soporta variante secondary, headingLevel h3 y modo compact', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(EmptyState, {
      props: {
        title: 'Sin experiencia',
        actionLabel: 'Agregar experiencia',
        actionHref: '/perfiles/editar',
        actionVariant: 'secondary',
        headingLevel: 'h3',
        compact: true,
      },
    });

    expect(html).toContain('<h3');
    expect(html).not.toContain('<h2');
    expect(html).toContain('btn btn-secondary');
    expect(html).toContain('px-4 py-6');
  });

  it('permite personalizar los slots "icon" y default', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(EmptyState, {
      props: {
        title: 'Sin sesión activa',
      },
      slots: {
        icon: '<span data-custom-icon="true">!</span>',
        default: '<button type="button">Elegir usuario</button>',
      },
    });

    expect(html).toContain('data-custom-icon="true"');
    expect(html).toContain('Elegir usuario');
  });
});
