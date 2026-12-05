import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ProfileAbout from '../../../src/components/profiles/ProfileAbout.astro';

describe('ProfileAbout.astro', () => {
  it('muestra el texto de presentación conservando saltos de línea', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileAbout, {
      props: { about: 'Primera línea\n\nSegunda línea' },
    });

    expect(html).toContain('id="presentacion"');
    expect(html).toContain('Presentación');
    expect(html).toContain('Primera línea\n\nSegunda línea');
    expect(html).toContain('whitespace-pre-line');
  });

  it('escapa el HTML del contenido', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileAbout, {
      props: { about: '<script>alert(1)</script>' },
    });

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('muestra un mensaje distinto a visitantes y dueño si está vacía', async () => {
    const container = await AstroContainer.create();
    const visitor = await container.renderToString(ProfileAbout, {
      props: { about: '   ' },
    });
    const owner = await container.renderToString(ProfileAbout, {
      props: { about: '', isOwner: true },
    });

    expect(visitor).toContain('todavía no escribió una presentación');
    expect(owner).toContain('Contá quién sos');
    expect(owner).toContain('Completar');
  });
});
