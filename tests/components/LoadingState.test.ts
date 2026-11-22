import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import LoadingState from '../../src/components/LoadingState.astro';

describe('LoadingState.astro', () => {
  it('renderiza la variante spinner por defecto con atributos de accesibilidad', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(LoadingState);

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('Cargando…');
    expect(html).toContain('animate-spin');
    expect(html).toContain('aria-hidden="true"');
  });

  it('permite personalizar el texto de carga', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(LoadingState, {
      props: {
        label: 'Buscando ofertas…',
      },
    });

    expect(html).toContain('Buscando ofertas…');
  });

  it('renderiza la variante skeleton con la cantidad de líneas configurada y texto sr-only', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(LoadingState, {
      props: {
        variant: 'skeleton',
        lines: 4,
        label: 'Cargando perfil…',
      },
    });

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('<span class="sr-only">Cargando perfil…</span>');
    const pulseBars = html.match(/animate-pulse/g) ?? [];
    expect(pulseBars).toHaveLength(4);
  });

  it('renderiza la variante inline compacta', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(LoadingState, {
      props: {
        variant: 'inline',
        label: 'Guardando…',
      },
    });

    expect(html).toContain('<span');
    expect(html).toContain('inline-flex');
    expect(html).toContain('role="status"');
    expect(html).toContain('Guardando…');
    expect(html).toContain('animate-spin');
  });
});
