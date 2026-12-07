import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ProfileSkills from '../../src/components/profiles/ProfileSkills.astro';

describe('ProfileSkills.astro', () => {
  it('lista cada habilidad como ítem', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileSkills, {
      props: { skills: ['TypeScript', 'Astro', 'Preact'] },
    });

    expect(html).toContain('id="habilidades"');
    expect(html.match(/<li/g)).toHaveLength(3);
    expect(html).toContain('TypeScript');
    expect(html).toContain('Preact');
  });

  it('escapa el contenido de las habilidades', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileSkills, {
      props: { skills: ['<img src=x onerror=alert(1)>'] },
    });

    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img');
  });

  it('muestra el estado vacío', async () => {
    const container = await AstroContainer.create();
    const visitor = await container.renderToString(ProfileSkills, {
      props: { skills: [] },
    });
    const owner = await container.renderToString(ProfileSkills, {
      props: { skills: [], isOwner: true },
    });

    expect(visitor).toContain('todavía no cargó habilidades');
    expect(owner).toContain('Suma las tecnologías');
    expect(visitor).not.toContain('<ul');
  });
});
