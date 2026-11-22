import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Footer from '../../src/components/Footer.astro';

describe('Footer.astro', () => {
  it('renderiza el pie de página con la descripción y navegación accesible', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Footer);

    expect(html).toContain('<footer');
    expect(html).toContain(
      'Plataforma Profesional y de Empleo · Entorno de demostración con SSR.'
    );
    expect(html).toContain('aria-label="Enlaces de pie de página"');
  });

  it('incluye los enlaces esperados a perfiles, ofertas y postulaciones', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Footer);

    expect(html).toMatch(/<a[^>]*href="\/perfiles"[^>]*>\s*Perfiles\s*<\/a>/);
    expect(html).toMatch(/<a[^>]*href="\/ofertas"[^>]*>\s*Ofertas\s*<\/a>/);
    expect(html).toMatch(
      /<a[^>]*href="\/postulaciones"[^>]*>\s*Postulaciones\s*<\/a>/
    );
  });

  it('permite reemplazar el contenido mediante el slot nombrado "footer"', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Footer, {
      slots: {
        footer: '<footer data-custom="true">Pie personalizado</footer>',
      },
    });

    expect(html).toContain('Pie personalizado');
    expect(html).toContain('data-custom="true"');
    expect(html).not.toContain('Enlaces de pie de página');
  });
});
