// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ExperienceEditor, {
  MAX_EXPERIENCE,
} from '../../src/components/profiles/ExperienceEditor';
import {
  emptyExperienceRow,
  type ExperienceFormRow,
} from '../../src/lib/client/profileForm';

const filled: ExperienceFormRow = {
  id: 'exp-1',
  role: 'Dev',
  company: 'Nube',
  startDate: '2023-03',
  endDate: '',
  current: true,
  description: 'Trabajo',
};

function Harness({
  initial = [] as ExperienceFormRow[],
  errors = {} as Record<string, string>,
  onChange = vi.fn(),
  onClearError = vi.fn(),
}) {
  const [rows, setRows] = useState(initial);
  return (
    <ExperienceEditor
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

describe('ExperienceEditor', () => {
  afterEach(() => {
    cleanup();
  });

  it('muestra el estado vacío y permite agregar la primera experiencia', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    expect(
      screen.getByText('Todavía no agregaste experiencia laboral.')
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Agregar experiencia' })
    );

    expect(onChange).toHaveBeenCalledTimes(1);
    const rows = onChange.mock.calls[0][0] as ExperienceFormRow[];
    expect(rows).toHaveLength(1);
    expect(rows[0].id).not.toBe('');
    expect(screen.getByRole('group', { name: 'Experiencia 1' })).toBeTruthy();
    expect(document.activeElement?.id).toBe('perfil-experience-0-role');
  });

  it('precarga una fila con sus campos etiquetados', () => {
    render(<Harness initial={[filled]} />);

    expect((screen.getByLabelText(/Puesto/) as HTMLInputElement).value).toBe(
      'Dev'
    );
    expect((screen.getByLabelText(/Empresa/) as HTMLInputElement).value).toBe(
      'Nube'
    );
    expect((screen.getByLabelText(/Inicio/) as HTMLInputElement).value).toBe(
      '2023-03'
    );
    expect(
      (screen.getByLabelText(/Descripción/) as HTMLTextAreaElement).value
    ).toBe('Trabajo');
    expect(
      (screen.getByLabelText('Trabajo actualmente aquí') as HTMLInputElement)
        .checked
    ).toBe(true);
  });

  it('deshabilita la fecha de fin si es el trabajo actual', () => {
    render(<Harness initial={[filled]} />);
    expect((screen.getByLabelText(/^Fin/) as HTMLInputElement).disabled).toBe(
      true
    );

    fireEvent.click(screen.getByLabelText('Trabajo actualmente aquí'));
    expect((screen.getByLabelText(/^Fin/) as HTMLInputElement).disabled).toBe(
      false
    );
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

    fireEvent.input(screen.getByLabelText(/Puesto/), {
      target: { value: 'Tech Lead' },
    });

    expect(onChange.mock.calls[0][0][0].role).toBe('Tech Lead');
    expect(onClearError).toHaveBeenCalledWith('experience.0.role');
  });

  it('muestra los errores junto a cada campo de la fila', () => {
    render(
      <Harness
        initial={[{ ...filled, role: '', current: false }]}
        errors={{
          'experience.0.role': 'El puesto debe tener entre 2 y 80 caracteres.',
          'experience.0.endDate': 'Indica la fecha de fin.',
          experience: 'Puedes cargar hasta 10 experiencias.',
        }}
      />
    );

    expect(
      document.getElementById('perfil-experience-0-role-error')?.textContent
    ).toContain('entre 2 y 80');
    expect(
      document.getElementById('perfil-experience-0-endDate-error')?.textContent
    ).toContain('fecha de fin');
    expect(screen.getByLabelText(/Puesto/).getAttribute('aria-invalid')).toBe(
      'true'
    );
    expect(
      screen.getByText('Puedes cargar hasta 10 experiencias.')
    ).toBeTruthy();
  });

  it('quita una fila y limpia los errores de la lista', () => {
    const onChange = vi.fn();
    const onClearError = vi.fn();
    render(
      <Harness
        initial={[filled, { ...filled, id: 'exp-2', role: 'Jr' }]}
        onChange={onChange}
        onClearError={onClearError}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Quitar experiencia 1' })
    );

    expect(
      onChange.mock.calls[0][0].map((row: ExperienceFormRow) => row.id)
    ).toEqual(['exp-2']);
    expect(onClearError).toHaveBeenCalledWith('experience');
    expect(screen.getAllByRole('group')).toHaveLength(1);
  });

  it('bloquea agregar más al llegar al máximo', () => {
    const rows = Array.from({ length: MAX_EXPERIENCE }, () =>
      emptyExperienceRow()
    );
    render(<Harness initial={rows} />);

    expect(
      (
        screen.getByRole('button', {
          name: 'Agregar experiencia',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
    expect(screen.getByText(/máximo de 10 experiencias/)).toBeTruthy();
  });
});
