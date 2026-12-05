const MONTHS_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

const YEAR_MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

export const CURRENT_LABEL = 'Actualidad';

export function getInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);

  if (words.length === 0) {
    return '?';
  }

  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return `${first}${last}`.toUpperCase();
}

export function formatYearMonth(value: string): string {
  const match = YEAR_MONTH.exec(value);
  if (!match) {
    return value;
  }

  const [, year, month] = match;
  return `${MONTHS_ES[Number(month) - 1]} ${year}`;
}

export function formatExperiencePeriod(
  startDate: string,
  endDate: string | null
): string {
  const end = endDate === null ? CURRENT_LABEL : formatYearMonth(endDate);
  return `${formatYearMonth(startDate)} – ${end}`;
}

export function formatEducationPeriod(
  startYear: number,
  endYear: number | null
): string {
  return `${startYear} – ${endYear === null ? 'En curso' : endYear}`;
}
