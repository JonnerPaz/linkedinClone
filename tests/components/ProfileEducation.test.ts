import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ProfileEducation from '../../src/components/profiles/ProfileEducation.astro';
import type { Education } from '../../src/lib/types';

const education: Education[] = [
  {
    id: 'd1',
    degree: 'Licenciatura en Sistemas',
    institution: 'Universidad Nacional',
    startYear: 2014,
    endYear: 2019,
  },
  {
    id: 'd2',
    degree: 'Maestría en Software',
    institution: 'Instituto Tecnológico',
    startYear: 2024,
    endYear: null,
  },
];

describe('ProfileEducation.astro', () => {
  it('muestra institución, título y período', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileEducation, {
      props: { education },
    });

    expect(html).toContain('id="formacion"');
    expect(html).toContain('Universidad Nacional');
    expect(html).toContain('Licenciatura en Sistemas');
    expect(html).toContain('2014 – 2019');
    expect(html).toContain('2024 – En curso');
  });

  it('ordena primero los estudios en curso', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileEducation, {
      props: { education },
    });

    expect(html.indexOf('Instituto Tecnológico')).toBeLessThan(
      html.indexOf('Universidad Nacional')
    );
  });

  it('muestra el estado vacío para visitantes y dueño', async () => {
    const container = await AstroContainer.create();
    const visitor = await container.renderToString(ProfileEducation, {
      props: { education: [] },
    });
    const owner = await container.renderToString(ProfileEducation, {
      props: { education: [], isOwner: true },
    });

    expect(visitor).toContain('todavía no cargó su formación');
    expect(owner).toContain('Agrega estudios');
  });
});
