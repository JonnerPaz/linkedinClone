import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ProfileAvatar from '../../src/components//profiles/ProfileAvatar.astro';

describe('ProfileAvatar.astro', () => {
  it('muestra la foto con texto alternativo cuando hay photoUrl', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileAvatar, {
      props: { name: 'Ana Torres', photoUrl: '/avatars/ana.png' },
    });

    expect(html).toContain('<img');
    expect(html).toContain('src="/avatars/ana.png"');
    expect(html).toContain('alt="Foto de perfil de Ana Torres"');
    expect(html).not.toContain('role="img"');
  });

  it('muestra las iniciales accesibles cuando no hay foto', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileAvatar, {
      props: { name: 'Ana Torres', photoUrl: null },
    });

    expect(html).not.toContain('<img');
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Avatar de Ana Torres"');
    expect(html).toContain('AT');
  });

  it('trata una photoUrl vacía como sin foto', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileAvatar, {
      props: { name: 'Luis Mendoza', photoUrl: '   ' },
    });

    expect(html).not.toContain('<img');
    expect(html).toContain('LM');
  });

  it('aplica el tamaño pedido y cae a md si es desconocido', async () => {
    const container = await AstroContainer.create();
    const large = await container.renderToString(ProfileAvatar, {
      props: { name: 'Ana Torres', size: 'lg' },
    });
    const unknown = await container.renderToString(ProfileAvatar, {
      props: { name: 'Ana Torres', size: 'xl' as 'lg' },
    });

    expect(large).toContain('h-28');
    expect(unknown).toContain('h-14');
  });
});
