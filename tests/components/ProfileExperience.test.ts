import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ProfileExperience from '../../src/components/profiles/ProfileExperience.astro';
import type { Experience } from '../../src/lib/types';

const experience: Experience[] = [
  {
    id: 'e2',
    role: 'Frontend Developer',
    company: 'Estudio Delta',
    startDate: '2020-06',
    endDate: '2023-02',
    description: 'Componentes reutilizables.',
  },
  {
    id: 'e1',
    role: 'Senior Frontend Engineer',
    company: 'Nube Sur',
    startDate: '2023-03',
    endDate: null,
  },
];

describe('ProfileExperience.astro', () => {
  it('lista cada experiencia con puesto, empresa y período', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileExperience, {
      props: { experience },
    });

    expect(html).toContain('Senior Frontend Engineer');
    expect(html).toContain('Nube Sur');
    expect(html).toContain('mar 2023 – Actualidad');
    expect(html).toContain('jun 2020 – feb 2023');
    expect(html).toContain('Componentes reutilizables.');
    expect(html).toContain('<ol');
  });

  it('ordena primero la experiencia actual', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileExperience, {
      props: { experience },
    });

    expect(html.indexOf('Senior Frontend Engineer')).toBeLessThan(
      html.indexOf('Frontend Developer')
    );
  });

  it('no modifica el arreglo recibido', async () => {
    const container = await AstroContainer.create();
    const copy = [...experience];
    await container.renderToString(ProfileExperience, {
      props: { experience: copy },
    });

    expect(copy.map((item) => item.id)).toEqual(['e2', 'e1']);
  });

  it('muestra el estado vacío', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileExperience, {
      props: { experience: [] },
    });

    expect(html).toContain('todavía no cargó experiencia laboral');
    expect(html).not.toContain('<ol');
  });
});
