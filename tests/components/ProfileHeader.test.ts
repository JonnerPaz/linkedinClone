import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ProfileHeader from '../../src/components/profiles/ProfileHeader.astro';

const user = {
  id: 'user-ana',
  name: 'Ana Torres',
  headline: 'Frontend Senior',
  photoUrl: null,
  location: 'Buenos Aires, Argentina',
};

describe('ProfileHeader.astro', () => {
  it('renderiza el nombre como h1 con titular y ubicación', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileHeader, {
      props: { user },
    });

    expect(html).toMatch(/<h1[^>]*>\s*Ana Torres\s*<\/h1>/);
    expect(html).toContain('Frontend Senior');
    expect(html).toContain('Buenos Aires, Argentina');
    expect(html).toContain('aria-label="Avatar de Ana Torres"');
  });

  it('ofrece editar sólo al dueño del perfil', async () => {
    const container = await AstroContainer.create();
    const owner = await container.renderToString(ProfileHeader, {
      props: { user, isOwner: true },
    });
    const visitor = await container.renderToString(ProfileHeader, {
      props: { user },
    });

    expect(owner).toContain('href="/perfiles/editar"');
    expect(owner).toContain('Tu perfil');
    expect(visitor).not.toContain('/perfiles/editar');
    expect(visitor).toContain('href="/perfiles"');
  });

  it('omite la ubicación cuando está vacía', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileHeader, {
      props: { user: { ...user, location: '' } },
    });

    expect(html).not.toContain('<svg');
  });

  it('usa la foto si existe', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileHeader, {
      props: { user: { ...user, photoUrl: 'https://example.com/a.png' } },
    });

    expect(html).toContain('src="https://example.com/a.png"');
  });
});
