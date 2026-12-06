// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import PhotoPreview from '../../src/components/profiles/PhotoPreview';

describe('PhotoPreview', () => {
  afterEach(() => {
    cleanup();
  });

  it('muestra las iniciales cuando no hay URL', () => {
    render(<PhotoPreview name="Ana Torres" photoUrl="" />);

    expect(
      screen.getByRole('img', { name: 'Vista previa con tus iniciales' })
        .textContent
    ).toBe('AT');
    expect(
      screen.getByText('Sin foto: se muestran tus iniciales.')
    ).toBeTruthy();
  });

  it('muestra la imagen con texto alternativo cuando la URL es válida', () => {
    render(
      <PhotoPreview name="Ana Torres" photoUrl="https://example.com/ana.png" />
    );

    const img = screen.getByRole('img', {
      name: 'Vista previa de la foto de Ana Torres',
    });
    expect(img.getAttribute('src')).toBe('https://example.com/ana.png');
    expect(screen.getByText('Así se verá tu foto de perfil.')).toBeTruthy();
  });

  it('acepta rutas locales y rechaza esquemas peligrosos', () => {
    const { rerender } = render(
      <PhotoPreview name="Ana" photoUrl="/avatars/ana.png" />
    );
    expect(
      screen.getByRole('img', { name: /Vista previa de la foto/ })
    ).toBeTruthy();

    rerender(<PhotoPreview name="Ana" photoUrl="javascript:alert(1)" />);
    expect(
      screen.queryByRole('img', { name: /Vista previa de la foto/ })
    ).toBeNull();
    expect(
      screen.getByRole('img', { name: 'Vista previa con tus iniciales' })
    ).toBeTruthy();
  });

  it('vuelve a las iniciales y avisa si la imagen no carga', () => {
    render(
      <PhotoPreview name="Ana Torres" photoUrl="https://example.com/rota.png" />
    );

    fireEvent.error(
      screen.getByRole('img', { name: /Vista previa de la foto/ })
    );

    expect(
      screen.getByRole('img', { name: 'Vista previa con tus iniciales' })
    ).toBeTruthy();
    expect(screen.getByText(/No se pudo cargar la imagen/)).toBeTruthy();
  });

  it('reintenta al cambiar la URL después de un error', () => {
    const { rerender } = render(
      <PhotoPreview name="Ana Torres" photoUrl="https://example.com/rota.png" />
    );
    fireEvent.error(
      screen.getByRole('img', { name: /Vista previa de la foto/ })
    );

    rerender(
      <PhotoPreview name="Ana Torres" photoUrl="https://example.com/ok.png" />
    );

    expect(
      screen
        .getByRole('img', { name: /Vista previa de la foto/ })
        .getAttribute('src')
    ).toBe('https://example.com/ok.png');
  });
});
