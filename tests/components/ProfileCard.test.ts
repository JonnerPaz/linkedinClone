import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ProfileCard from '../../src/components/profiles/ProfileCard.astro';

const user = {
  id: 'user-ana',
  name: 'Ana Torres',
  headline: 'Frontend Senior',
  photoUrl: null,
  location: 'Buenos Aires, Argentina',
  skills: ['TypeScript', 'Astro', 'Preact', 'Tailwind CSS', 'A11y'],
};

describe('ProfileCard.astro', () => {
  it('enlaza al perfil público y muestra datos principales', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileCard, {
      props: { user },
    });

    expect(html).toContain('href="/perfiles/user-ana"');
    expect(html).toContain('<h2');
    expect(html).toContain('Ana Torres');
    expect(html).toContain('Frontend Senior');
    expect(html).toContain('Buenos Aires, Argentina');
    expect(html).toContain('aria-label="Avatar de Ana Torres"');
  });

  it('limita las habilidades y resume el resto', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileCard, {
      props: { user },
    });

    expect(html).toContain('TypeScript');
    expect(html).toContain('Preact');
    expect(html).not.toContain('Tailwind CSS');
    expect(html).toContain('+2');
  });

  it('respeta maxSkills y headingLevel', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileCard, {
      props: { user, maxSkills: 0, headingLevel: 'h3' },
    });

    expect(html).toContain('<h3');
    expect(html).not.toContain('Habilidades destacadas');
  });

  it('marca el perfil del usuario activo', async () => {
    const container = await AstroContainer.create();
    const active = await container.renderToString(ProfileCard, {
      props: { user, isActiveUser: true },
    });
    const other = await container.renderToString(ProfileCard, {
      props: { user },
    });

    expect(active).toContain('Tu perfil');
    expect(other).not.toContain('Tu perfil');
  });

  it('omite la ubicación y las habilidades si no existen', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileCard, {
      props: { user: { ...user, location: '', skills: [] } },
    });

    expect(html).not.toContain('Habilidades destacadas');
    expect(html).not.toContain('text-xs text-ink-muted');
  });
});
