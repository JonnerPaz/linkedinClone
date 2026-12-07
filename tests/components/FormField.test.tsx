// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FormField from '../../src/components/profiles/FormField';

describe('FormField', () => {
  afterEach(() => {
    cleanup();
  });

  it('asocia la etiqueta con el control', () => {
    render(
      <FormField id="nombre" label="Nombre" value="Ana" onInput={() => {}} />
    );

    const input = screen.getByLabelText('Nombre') as HTMLInputElement;
    expect(input.tagName).toBe('INPUT');
    expect(input.value).toBe('Ana');
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(input.getAttribute('aria-describedby')).toBeNull();
  });

  it('marca los campos obligatorios sin depender sólo del asterisco', () => {
    render(
      <FormField
        id="nombre"
        label="Nombre"
        value=""
        onInput={() => {}}
        required
      />
    );

    const input = screen.getByLabelText(/Nombre/);
    expect(input.getAttribute('aria-required')).toBe('true');
  });

  it('muestra el error junto al campo y lo vincula con aria-describedby', () => {
    render(
      <FormField
        id="nombre"
        label="Nombre"
        value=""
        onInput={() => {}}
        hint="Como quieres que te vean"
        error="El nombre es obligatorio."
      />
    );

    const input = screen.getByLabelText('Nombre');
    const alert = screen.getByRole('alert');

    expect(alert.textContent).toBe('El nombre es obligatorio.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(
      'nombre-hint nombre-error'
    );
    expect(document.getElementById('nombre-hint')?.textContent).toContain(
      'Como quieres'
    );
  });

  it('notifica el valor escrito', () => {
    const onInput = vi.fn();
    render(<FormField id="nombre" label="Nombre" value="" onInput={onInput} />);

    fireEvent.input(screen.getByLabelText('Nombre'), {
      target: { value: 'Luis' },
    });

    expect(onInput).toHaveBeenCalledWith('Luis');
  });

  it('renderiza un textarea cuando es multilínea', () => {
    render(
      <FormField
        id="about"
        label="Presentación"
        value="Hola"
        onInput={() => {}}
        multiline
        rows={6}
      />
    );

    const textarea = screen.getByLabelText('Presentación');
    expect(textarea.tagName).toBe('TEXTAREA');
    expect(textarea.getAttribute('rows')).toBe('6');
  });

  it('respeta type, disabled y maxLength', () => {
    render(
      <FormField
        id="foto"
        label="Foto"
        value=""
        onInput={() => {}}
        type="url"
        disabled
        maxLength={200}
      />
    );

    const input = screen.getByLabelText('Foto') as HTMLInputElement;
    expect(input.type).toBe('url');
    expect(input.disabled).toBe(true);
    expect(input.maxLength).toBe(200);
  });

  it('muestra un contador de caracteres vinculado al campo', () => {
    render(
      <FormField
        id="about"
        label="Acerca"
        value="Hola"
        onInput={() => {}}
        multiline
        maxLength={10}
        showCounter
      />
    );

    expect(document.getElementById('about-counter')?.textContent).toBe(
      '4 / 10 caracteres'
    );
    expect(
      screen.getByLabelText('Acerca').getAttribute('aria-describedby')
    ).toBe('about-counter');
  });

  it('resalta el contador al llegar al límite y no lo muestra sin maxLength', () => {
    const { rerender } = render(
      <FormField
        id="about"
        label="Acerca"
        value="1234567890"
        onInput={() => {}}
        maxLength={10}
        showCounter
      />
    );
    expect(document.getElementById('about-counter')?.className).toContain(
      'text-danger-700'
    );

    rerender(
      <FormField
        id="about"
        label="Acerca"
        value="1234"
        onInput={() => {}}
        showCounter
      />
    );
    expect(document.getElementById('about-counter')).toBeNull();
  });
});
