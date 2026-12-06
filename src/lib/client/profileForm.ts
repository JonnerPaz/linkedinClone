import type {
  Education,
  Experience,
  ProfileUpdateInput,
  UserProfile,
} from '../types';

export interface ExperienceFormRow {
  id: string;
  role: string;
  company: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface EducationFormRow {
  id: string;
  degree: string;
  institution: string;
  startYear: string;
  endYear: string;
}

export interface ProfileFormValues {
  name: string;
  headline: string;
  photoUrl: string;
  about: string;
  location: string;
  experience: ExperienceFormRow[];
  education: EducationFormRow[];
  skills: string[];
}

export function createRowId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `row-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function emptyExperienceRow(): ExperienceFormRow {
  return {
    id: createRowId(),
    role: '',
    company: '',
    startDate: '',
    endDate: '',
    current: false,
    description: '',
  };
}

export function emptyEducationRow(): EducationFormRow {
  return {
    id: createRowId(),
    degree: '',
    institution: '',
    startYear: '',
    endYear: '',
  };
}

function experienceToRow(item: Experience): ExperienceFormRow {
  return {
    id: item.id,
    role: item.role,
    company: item.company,
    startDate: item.startDate,
    endDate: item.endDate ?? '',
    current: item.endDate === null,
    description: item.description ?? '',
  };
}

function educationToRow(item: Education): EducationFormRow {
  return {
    id: item.id,
    degree: item.degree,
    institution: item.institution,
    startYear: String(item.startYear),
    endYear: item.endYear === null ? '' : String(item.endYear),
  };
}

export function profileToFormValues(
  profile: Pick<
    UserProfile,
    | 'name'
    | 'headline'
    | 'photoUrl'
    | 'about'
    | 'location'
    | 'experience'
    | 'education'
    | 'skills'
  >
): ProfileFormValues {
  return {
    name: profile.name,
    headline: profile.headline,
    photoUrl: profile.photoUrl ?? '',
    about: profile.about,
    location: profile.location,
    experience: profile.experience.map(experienceToRow),
    education: profile.education.map(educationToRow),
    skills: [...profile.skills],
  };
}

export function formValuesToInput(
  values: ProfileFormValues
): ProfileUpdateInput {
  return {
    name: values.name,
    headline: values.headline,
    photoUrl: values.photoUrl.trim() === '' ? null : values.photoUrl,
    about: values.about,
    location: values.location,
    experience: values.experience.map((row) => ({
      id: row.id,
      role: row.role,
      company: row.company,
      startDate: row.startDate,
      endDate: row.current || row.endDate.trim() === '' ? null : row.endDate,
      description: row.description,
    })),
    education: values.education.map((row) => ({
      id: row.id,
      degree: row.degree,
      institution: row.institution,
      startYear: Number(row.startYear),
      endYear: row.endYear.trim() === '' ? null : Number(row.endYear),
    })),
    skills: [...values.skills],
  };
}

/** Compara dos estados del formulario para saber si hay cambios sin guardar. */
export function hasUnsavedChanges(
  initial: ProfileFormValues,
  current: ProfileFormValues
): boolean {
  return JSON.stringify(initial) !== JSON.stringify(current);
}
