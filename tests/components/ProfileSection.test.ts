import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ProfileSection from '../../src/components/profiles/ProfileSection.astro';

describe('ProfileSection.astro', () => {
  it('renderiza una sección etiquetada por su título', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileSection, {
      props: { id: 'experiencia', title: 'Experiencia' },
      slots: { default: '<p>Contenido</p>' },
    });

    expect(html).toContain('id="experiencia"');
    expect(html).toContain('aria-labelledby="experiencia-titulo"');
    expect(html).toMatch(
      /<h2 id="experiencia-titulo"[^>]*>\s*Experiencia\s*<\/h2>/
    );
    expect(html).toContain('<p>Contenido</p>');
  });

  it('muestra el mensaje vacío y oculta el slot cuando isEmpty', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileSection, {
      props: { id: 'formacion', title: 'Formación', isEmpty: true },
      slots: { default: '<p>No debería verse</p>' },
    });

    expect(html).toContain('Todavía no hay información en esta sección.');
    expect(html).not.toContain('No debería verse');
    expect(html).not.toContain('Completar');
  });

  it('al dueño le muestra un mensaje propio y el enlace para completar', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileSection, {
      props: {
        id: 'habilidades',
        title: 'Habilidades',
        isEmpty: true,
        isOwner: true,
        ownerEmptyMessage: 'Agregá tus habilidades.',
      },
    });

    expect(html).toContain('Agregá tus habilidades.');
    expect(html).toContain('href="/perfiles/editar"');
    expect(html).toContain('Completar');
  });
});
