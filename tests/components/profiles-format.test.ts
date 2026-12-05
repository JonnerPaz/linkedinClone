import { describe, expect, it } from 'vitest';
import {
  formatEducationPeriod,
  formatExperiencePeriod,
  formatYearMonth,
  getInitials,
} from '../../src/components/profiles/format';

describe('profiles/format', () => {
  it('getInitials usa la primera y la última palabra', () => {
    expect(getInitials('Ana Torres')).toBe('AT');
    expect(getInitials('  maría   del   carmen  pérez ')).toBe('MP');
    expect(getInitials('Luis')).toBe('L');
  });

  it('getInitials devuelve ? si no hay nombre', () => {
    expect(getInitials('   ')).toBe('?');
    expect(getInitials('')).toBe('?');
  });

  it('formatYearMonth abrevia el mes en español', () => {
    expect(formatYearMonth('2023-03')).toBe('mar 2023');
    expect(formatYearMonth('2020-12')).toBe('dic 2020');
  });

  it('formatYearMonth devuelve el valor original si el formato es inválido', () => {
    expect(formatYearMonth('2023-13')).toBe('2023-13');
    expect(formatYearMonth('hoy')).toBe('hoy');
  });

  it('formatExperiencePeriod marca Actualidad cuando no hay fin', () => {
    expect(formatExperiencePeriod('2023-03', null)).toBe(
      'mar 2023 – Actualidad'
    );
    expect(formatExperiencePeriod('2020-06', '2023-02')).toBe(
      'jun 2020 – feb 2023'
    );
  });

  it('formatEducationPeriod marca En curso cuando no hay año de fin', () => {
    expect(formatEducationPeriod(2016, 2021)).toBe('2016 – 2021');
    expect(formatEducationPeriod(2024, null)).toBe('2024 – En curso');
  });
});
