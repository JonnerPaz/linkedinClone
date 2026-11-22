import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Alert from '../../src/components/Alert.astro';

describe('Alert.astro', () => {
  it('renderiza la variante info por defecto con role="status" y aria-live="polite"', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Alert, {
      props: {
        message: 'Información del sistema.',
      },
    });

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('border-info-200');
    expect(html).toContain('bg-info-50');
    expect(html).toContain('text-info-700');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('<svg');
    expect(html).toContain('Información del sistema.');
  });

  it('renderiza la variante success con tokens semánticos y role="status"', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Alert, {
      props: {
        variant: 'success',
        title: 'Guardado',
        message: 'Perfil actualizado.',
      },
    });

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('border-success-200');
    expect(html).toContain('bg-success-50');
    expect(html).toContain('text-success-700');
    expect(html).toContain('Guardado');
    expect(html).toContain('Perfil actualizado.');
  });

  it('renderiza warning y danger con role="alert", aria-live="assertive" e iconos distintos por variante', async () => {
    const container = await AstroContainer.create();
    const infoHtml = await container.renderToString(Alert, {
      props: { variant: 'info', message: 'Info' },
    });
    const successHtml = await container.renderToString(Alert, {
      props: { variant: 'success', message: 'Éxito' },
    });
    const warningHtml = await container.renderToString(Alert, {
      props: { variant: 'warning', message: 'Advertencia importante.' },
    });
    const dangerHtml = await container.renderToString(Alert, {
      props: { variant: 'danger', message: 'Error al guardar.' },
    });

    expect(warningHtml).toContain('role="alert"');
    expect(warningHtml).toContain('aria-live="assertive"');
    expect(warningHtml).toContain('border-warning-200');
    expect(warningHtml).toContain('bg-warning-50');
    expect(warningHtml).toContain('text-warning-700');

    expect(dangerHtml).toContain('role="alert"');
    expect(dangerHtml).toContain('aria-live="assertive"');
    expect(dangerHtml).toContain('border-danger-200');
    expect(dangerHtml).toContain('bg-danger-50');
    expect(dangerHtml).toContain('text-danger-700');

    const extractSvg = (html: string) => html.match(/<svg[\s\S]*?<\/svg>/)?.[0];
    const svgs = [
      extractSvg(infoHtml),
      extractSvg(successHtml),
      extractSvg(warningHtml),
      extractSvg(dangerHtml),
    ];
    expect(svgs.every(Boolean)).toBe(true);
    expect(new Set(svgs).size).toBe(4);
  });

  it('permite sobrescribir role manteniendo aria-live sincronizado', async () => {
    const container = await AstroContainer.create();
    const urgentInfo = await container.renderToString(Alert, {
      props: {
        variant: 'info',
        role: 'alert',
        message: 'Urgente',
      },
    });
    const politeDanger = await container.renderToString(Alert, {
      props: {
        variant: 'danger',
        role: 'status',
        message: 'Aviso',
      },
    });

    expect(urgentInfo).toContain('role="alert"');
    expect(urgentInfo).toContain('aria-live="assertive"');
    expect(politeDanger).toContain('role="status"');
    expect(politeDanger).toContain('aria-live="polite"');
  });

  it('soporta title solo, message solo y ambos combinados', async () => {
    const container = await AstroContainer.create();
    const titleOnly = await container.renderToString(Alert, {
      props: { title: 'Solo título' },
    });
    const messageOnly = await container.renderToString(Alert, {
      props: { message: 'Solo mensaje' },
    });
    const both = await container.renderToString(Alert, {
      props: { title: 'Título', message: 'Detalle' },
    });

    expect(titleOnly).toContain('<p class="font-semibold">Solo título</p>');
    expect(messageOnly).not.toContain('font-semibold');
    expect(messageOnly).toContain('Solo mensaje');
    expect(both).toContain('<p class="font-semibold">Título</p>');
    expect(both).toMatch(/<p class="mt-1">\s*Detalle\s*<\/p>/);
  });

  it('soporta slot por defecto solo y combinado con title y message', async () => {
    const container = await AstroContainer.create();
    const slotOnly = await container.renderToString(Alert, {
      slots: {
        default: '<a href="/ofertas">Ver ofertas</a>',
      },
    });
    const withTitle = await container.renderToString(Alert, {
      props: { title: 'Atención' },
      slots: {
        default: '<a href="/ofertas">Ver ofertas</a>',
      },
    });

    expect(slotOnly).toContain('role="status"');
    expect(slotOnly).toContain('href="/ofertas"');
    expect(slotOnly).toContain('Ver ofertas');

    expect(withTitle).toContain('Atención');
    expect(withTitle).toContain('mt-1.5');
    expect(withTitle).toContain('href="/ofertas"');
  });

  it('no renderiza nada cuando title, message y slot están vacíos o con espacios', async () => {
    const container = await AstroContainer.create();
    const emptyProps = await container.renderToString(Alert, {});
    const whitespaceProps = await container.renderToString(Alert, {
      props: { title: '   ', message: '\n\t' },
    });
    const whitespaceSlot = await container.renderToString(Alert, {
      slots: { default: '   \n  ' },
    });

    expect(emptyProps.trim()).toBe('');
    expect(whitespaceProps.trim()).toBe('');
    expect(whitespaceSlot.trim()).toBe('');
  });

  it('reenvía clases personalizadas junto a las clases base y de variante', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Alert, {
      props: {
        message: 'Con clase',
        class: 'mb-4 custom-alert',
      },
    });

    expect(html).toContain('mb-4');
    expect(html).toContain('custom-alert');
    expect(html).toContain('bg-info-50');
    expect(html).toContain('rounded-lg');
  });

  it('escapa automáticamente payloads HTML/XSS en title y message', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Alert, {
      props: {
        title: '<script>alert(1)</script>',
        message: '<img src=x onerror=alert(2)>',
      },
    });

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img ');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(2)&gt;');
  });

  it('recurre de forma segura a la variante info ante claves de prototipo o variantes inválidas', async () => {
    const container = await AstroContainer.create();
    const infoHtml = await container.renderToString(Alert, {
      props: { variant: 'info', message: 'Referencia' },
    });
    const infoSvg = infoHtml.match(/<svg[\s\S]*?<\/svg>/)?.[0];
    expect(infoSvg).toBeTruthy();

    const invalidVariants = [
      'toString',
      'constructor',
      'valueOf',
      'hasOwnProperty',
      '__proto__',
      'unknown',
    ];

    for (const invalidVariant of invalidVariants) {
      const html = await container.renderToString(Alert, {
        props: {
          variant: invalidVariant as never,
          message: `Variante ${invalidVariant}`,
        },
      });

      expect(html).toContain('role="status"');
      expect(html).toContain('aria-live="polite"');
      expect(html).toContain('border-info-200');
      expect(html).toContain('bg-info-50');
      expect(html).toContain('text-info-700');
      expect(html.match(/<svg[\s\S]*?<\/svg>/)?.[0]).toBe(infoSvg);
    }
  });

  it('recurre al rol y aria-live por defecto cuando role es vacío o inválido', async () => {
    const container = await AstroContainer.create();
    const invalidRoles = ['', 'invalid', 'banner'];

    for (const invalidRole of invalidRoles) {
      for (const variant of ['danger', 'warning'] as const) {
        const html = await container.renderToString(Alert, {
          props: {
            variant,
            role: invalidRole as never,
            message: 'Alerta crítica',
          },
        });

        expect(html).toContain('role="alert"');
        expect(html).toContain('aria-live="assertive"');
        expect(html).not.toContain('role=""');
        expect(html).not.toMatch(/<div[^>]*\srole(?=[\s>])/);
      }

      for (const variant of ['info', 'success'] as const) {
        const html = await container.renderToString(Alert, {
          props: {
            variant,
            role: invalidRole as never,
            message: 'Aviso informativo',
          },
        });

        expect(html).toContain('role="status"');
        expect(html).toContain('aria-live="polite"');
        expect(html).not.toContain('role=""');
        expect(html).not.toMatch(/<div[^>]*\srole(?=[\s>])/);
      }
    }
  });
});
