// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import EducationEditor, {
  MAX_EDUCATION,
} from '../../src/components/profiles/EducationEditor';
import {
  emptyEducationRow,
  type EducationFormRow,
} from '../../src/lib/client/profileForm';

const filled: EducationFormRow = {
  id: 'edu-1',
  degree: 'Licenciatura',
  institution: 'UBA',
  startYear: '2016',
  endYear: '2021',
};

function Harness({
  initial = [] as EducationFormRow[],
  errors = {} as Record<string, string>,
  onChange = vi.fn(),
  onClearError = vi.fn(),
}) {
  const [rows, setRows] = useState(initial);
  return (
    <EducationEditor
      rows={rows}
      errors={errors}
      onClearError={onClearError}
      onChange={(next) => {
        onChange(next);
        setRows(next);
      }}
    />
  );
}

describe('EducationEditor', () => {
  afterEach(() => {
    cleanup();
  });

  it('muestra el estado vacío y agrega la primera fila con foco en institución', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    expect(screen.getByText('Todavía no agregaste formación.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Agregar formación' }));

    expect(onChange.mock.calls[0][0]).toHaveLength(1);
    expect(screen.getByRole('group', { name: 'Formación 1' })).toBeTruthy();
    expect(document.activeElement?.id).toBe('perfil-education-0-institution');
  });

  it('precarga los campos con etiquetas y años numéricos', () => {
    render(<Harness initial={[filled]} />);

    expect(
      (screen.getByLabelText(/Institución/) as HTMLInputElement).value
    ).toBe('UBA');
    expect(
      (screen.getByLabelText(/Título o curso/) as HTMLInputElement).value
    ).toBe('Licenciatura');
    const start = screen.getByLabelText(/Año de inicio/) as HTMLInputElement;
    expect(start.value).toBe('2016');
    expect(start.getAttribute('inputmode')).toBe('numeric');
    expect(
      (screen.getByLabelText(/Año de fin/) as HTMLInputElement).value
    ).toBe('2021');
  });

  it('edita un campo y limpia solo su error', () => {
    const onChange = vi.fn();
    const onClearError = vi.fn();
    render(
      <Harness
        initial={[filled]}
        onChange={onChange}
        onClearError={onClearError}
      />
    );

    fireEvent.input(screen.getByLabelText(/Año de fin/), {
      target: { value: '2022' },
    });

    expect(onChange.mock.calls[0][0][0].endYear).toBe('2022');
    expect(onClearError).toHaveBeenCalledWith('education.0.endYear');
  });

  it('muestra los errores junto a cada campo', () => {
    render(
      <Harness
        initial={[{ ...filled, startYear: '' }]}
        errors={{
          'education.0.startYear': 'El año de inicio debe ser un entero.',
          education: 'Puedes cargar hasta 10 estudios.',
        }}
      />
    );

    expect(
      document.getElementById('perfil-education-0-startYear-error')?.textContent
    ).toContain('entero');
    expect(
      screen.getByLabelText(/Año de inicio/).getAttribute('aria-invalid')
    ).toBe('true');
    expect(screen.getByText('Puedes cargar hasta 10 estudios.')).toBeTruthy();
  });

  it('quita una fila', () => {
    const onChange = vi.fn();
    render(<Harness initial={[filled]} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Quitar formación 1' }));

    expect(onChange).toHaveBeenCalledWith([]);
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('bloquea agregar más al llegar al máximo', () => {
    const rows = Array.from({ length: MAX_EDUCATION }, () =>
      emptyEducationRow()
    );
    render(<Harness initial={rows} />);

    expect(
      (
        screen.getByRole('button', {
          name: 'Agregar formación',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
  });
});
