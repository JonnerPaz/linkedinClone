// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SkillsEditor, {
  MAX_SKILLS,
  validateNewSkill,
} from '../../src/components/profiles/SkillsEditor';

function Harness({ initial = [] as string[], onChange = vi.fn() }) {
  const [skills, setSkills] = useState(initial);
  return (
    <SkillsEditor
      skills={skills}
      onChange={(next) => {
        onChange(next);
        setSkills(next);
      }}
    />
  );
}

function addSkill(value: string) {
  fireEvent.input(screen.getByLabelText('Agregar habilidad'), {
    target: { value },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Agregar' }));
}

describe('validateNewSkill', () => {
  it('rechaza vacías, largas, duplicadas y exceso de cantidad', () => {
    expect(validateNewSkill('  ', [])).toContain('Escribí una habilidad');
    expect(validateNewSkill('x'.repeat(31), [])).toContain('entre 1 y 30');
    expect(validateNewSkill('astro', ['Astro'])).toContain('ya está');
    expect(
      validateNewSkill(
        'Nueva',
        Array.from({ length: MAX_SKILLS }, (_, i) => `s${i}`)
      )
    ).toContain('hasta 20');
  });

  it('acepta habilidades válidas', () => {
    expect(validateNewSkill('  Tailwind   CSS ', ['Astro'])).toBeNull();
  });
});

describe('SkillsEditor', () => {
  afterEach(() => {
    cleanup();
  });

  it('muestra el estado vacío', () => {
    render(<Harness />);
    expect(screen.getByText('Todavía no agregaste habilidades.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('agrega una habilidad normalizando espacios y limpia el campo', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    addSkill('  Tailwind    CSS ');

    expect(onChange).toHaveBeenCalledWith(['Tailwind CSS']);
    expect(screen.getByText('Tailwind CSS')).toBeTruthy();
    expect(
      (screen.getByLabelText('Agregar habilidad') as HTMLInputElement).value
    ).toBe('');
    expect(screen.getByText(/1 de 20 habilidades/)).toBeTruthy();
  });

  it('agrega con Enter sin enviar el formulario', () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Harness />
      </form>
    );

    const input = screen.getByLabelText('Agregar habilidad');
    fireEvent.input(input, { target: { value: 'Preact' } });
    const notPrevented = fireEvent.keyDown(input, { key: 'Enter' });

    expect(notPrevented).toBe(false);
    expect(screen.getByText('Preact')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('muestra un error accesible si la habilidad es duplicada o vacía', () => {
    render(<Harness initial={['Astro']} />);

    addSkill('ASTRO');
    expect(screen.getByRole('alert').textContent).toContain(
      'ya está en tu lista'
    );
    expect(
      screen.getByLabelText('Agregar habilidad').getAttribute('aria-invalid')
    ).toBe('true');

    addSkill('');
    expect(screen.getByRole('alert').textContent).toContain(
      'Escribí una habilidad'
    );
  });

  it('quita una habilidad desde su botón accesible', () => {
    const onChange = vi.fn();
    render(<Harness initial={['Astro', 'Preact']} onChange={onChange} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Quitar habilidad Astro' })
    );

    expect(onChange).toHaveBeenCalledWith(['Preact']);
    expect(screen.queryByText('Astro')).toBeNull();
    expect(screen.getByText('Preact')).toBeTruthy();
  });

  it('muestra errores del servidor referidos a una habilidad', () => {
    render(
      <SkillsEditor
        skills={['Astro', 'astro']}
        onChange={() => {}}
        errors={{ 'skills.1': 'Esta habilidad está duplicada.' }}
      />
    );

    expect(screen.getByRole('alert').textContent).toBe(
      'astro: Esta habilidad está duplicada.'
    );
  });
});
