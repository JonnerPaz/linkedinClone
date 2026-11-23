import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import FieldError from '../../src/components/FieldError.astro';

describe('FieldError.astro', () => {
  it('renderiza <p> con id, role="alert", clase de peligro, icono decorativo y mensaje recortado', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FieldError, {
      props: {
        id: 'name-error',
        message: '  El nombre es obligatorio.  ',
      },
    });

    expect(html).toMatch(/<p[^>]*id="name-error"[^>]*role="alert"/);
    expect(html).toContain('text-danger-700');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('<svg');
    expect(html).toContain('El nombre es obligatorio.');
  });

  it('omite el atributo id cuando id no se proporciona o solo contiene espacios', async () => {
    const container = await AstroContainer.create();
    const withoutId = await container.renderToString(FieldError, {
      props: { message: 'Error general' },
    });
    const blankId = await container.renderToString(FieldError, {
      props: { id: '   ', message: 'Error general' },
    });

    expect(withoutId).toContain('<p');
    expect(withoutId).toContain('role="alert"');
    expect(withoutId).toContain('Error general');
    expect(withoutId).not.toMatch(/\sid=/);

    expect(blankId).toContain('<p');
    expect(blankId).toContain('role="alert"');
    expect(blankId).toContain('Error general');
    expect(blankId).not.toMatch(/\sid=/);
  });

  it('no renderiza nada cuando message es undefined, null, vacío o solo espacios', async () => {
    const container = await AstroContainer.create();
    const cases = [
      await container.renderToString(FieldError, {}),
      await container.renderToString(FieldError, {
        props: { id: 'x-error', message: undefined },
      }),
      await container.renderToString(FieldError, {
        props: { id: 'x-error', message: null },
      }),
      await container.renderToString(FieldError, {
        props: { id: 'x-error', message: '' },
      }),
      await container.renderToString(FieldError, {
        props: { id: 'x-error', message: '  \n\t ' },
      }),
    ];

    for (const html of cases) {
      expect(html.trim()).toBe('');
    }
  });

  it('no renderiza nada cuando el slot por defecto solo contiene espacios en blanco', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FieldError, {
      props: { id: 'x-error' },
      slots: { default: '   \n  ' },
    });

    expect(html.trim()).toBe('');
  });

  it('soporta contenido en el slot por defecto solo y combinado con message', async () => {
    const container = await AstroContainer.create();
    const slotOnly = await container.renderToString(FieldError, {
      props: { id: 'file-error' },
      slots: {
        default: 'Revisá los <a href="#formatos">formatos válidos</a>.',
      },
    });
    const withMessage = await container.renderToString(FieldError, {
      props: {
        id: 'file-error',
        message: 'Archivo inválido.',
      },
      slots: {
        default: '<a href="#formatos">Ver requisitos</a>',
      },
    });

    expect(slotOnly).toContain('<p');
    expect(slotOnly).toContain('id="file-error"');
    expect(slotOnly).toContain('role="alert"');
    expect(slotOnly).toContain('href="#formatos"');
    expect(slotOnly).toContain('formatos válidos');

    expect(withMessage).toContain('Archivo inválido.');
    expect(withMessage).toContain('Ver requisitos');
  });

  it('reenvía clases personalizadas y preserva ids con puntos de FieldErrors', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FieldError, {
      props: {
        id: 'experience.0.role-error',
        message: 'El puesto debe tener entre 2 y 80 caracteres.',
        class: 'mt-2 custom-field-error',
      },
    });

    expect(html).toContain('id="experience.0.role-error"');
    expect(html).toContain('text-danger-700');
    expect(html).toContain('mt-2');
    expect(html).toContain('custom-field-error');
    expect(html).toContain('El puesto debe tener entre 2 y 80 caracteres.');
  });

  it('escapa automáticamente payloads HTML/XSS en message', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FieldError, {
      props: {
        id: 'xss-error',
        message: '<script>alert("xss")</script>',
      },
    });

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert');
  });
});
