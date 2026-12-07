import type { TargetedEvent } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { updateProfile } from '../../lib/client/profileApi';
import {
  formValuesToInput,
  hasUnsavedChanges,
  profileToFormValues,
  type ProfileFormValues,
} from '../../lib/client/profileForm';
import { getErrorTargetId } from '../../lib/client/profileFocus';
import {
  getFirstErrorKey,
  omitErrorsFor,
  validateProfileForm,
  type ProfileFormErrors,
} from '../../lib/client/profileValidation';
import { hasFieldErrors } from '../../lib/shared/validation';
import type { UserProfile } from '../../lib/types';
import { EducationEditor } from './EducationEditor';
import { ExperienceEditor } from './ExperienceEditor';
import { FormField } from './FormField';
import { PhotoPreview } from './PhotoPreview';
import { SkillsEditor } from './SkillsEditor';

export const FIELD_ID_PREFIX = 'perfil';

export interface ProfileEditFormProps {
  profile: UserProfile;
  onSaved?: (profile: UserProfile) => void;
}

type FormStatus = 'idle' | 'submitting' | 'success' | 'error';

type ScalarField = 'name' | 'headline' | 'photoUrl' | 'location' | 'about';

export function ProfileEditForm({ profile, onSaved }: ProfileEditFormProps) {
  const [values, setValues] = useState<ProfileFormValues>(() =>
    profileToFormValues(profile)
  );
  const [savedValues, setSavedValues] = useState<ProfileFormValues>(() =>
    profileToFormValues(profile)
  );
  const [errors, setErrors] = useState<ProfileFormErrors>({});
  const [status, setStatus] = useState<FormStatus>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const messageRef = useRef<HTMLDivElement>(null);

  // Tras un envío fallido, el foco va al primer campo inválido o, si el error
  // es general, al mensaje. Corre después del render para que los campos
  // ya estén habilitados otra vez.
  useEffect(() => {
    if (focusRequest === 0) {
      return;
    }

    const key = getFirstErrorKey(errors);
    const targetId = key ? getErrorTargetId(key, FIELD_ID_PREFIX) : null;
    const target = targetId ? document.getElementById(targetId) : null;
    (target ?? messageRef.current)?.focus();
  }, [focusRequest]);

  const isSubmitting = status === 'submitting';
  const isDirty = hasUnsavedChanges(savedValues, values);

  // Avisa al navegador antes de cerrar o recargar con cambios sin guardar.
  useEffect(() => {
    if (!isDirty) {
      return;
    }

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);
  const fieldId = (key: string) => `${FIELD_ID_PREFIX}-${key}`;

  function touch() {
    if (status === 'success') {
      setStatus('idle');
      setMessage(null);
    }
  }

  function setScalar(field: ScalarField, value: string) {
    touch();
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => omitErrorsFor(current, field));
  }

  async function handleSubmit(event: TargetedEvent<HTMLFormElement, Event>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const found = validateProfileForm(values);
    if (hasFieldErrors(found)) {
      setErrors(found);
      setStatus('error');
      const count = Object.keys(found).length;
      setMessage(
        `Revisá los campos marcados antes de guardar (${count} ${count === 1 ? 'campo con error' : 'campos con errores'}).`
      );
      setFocusRequest((current) => current + 1);
      return;
    }

    setErrors({});
    setStatus('submitting');
    setMessage(null);

    const result = await updateProfile(profile.id, formValuesToInput(values));

    if (result.ok) {
      const saved = profileToFormValues(result.profile);
      setValues(saved);
      setSavedValues(saved);
      setStatus('success');
      setMessage('Tu perfil se actualizó correctamente.');
      onSaved?.(result.profile);
      return;
    }

    setErrors(result.fieldErrors);
    setStatus('error');
    setMessage(result.message);
    setFocusRequest((current) => current + 1);
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-busy={isSubmitting}
      aria-label="Editar perfil profesional"
      class="space-y-6"
    >
      <fieldset
        class="surface-card space-y-4 p-6 sm:p-8"
        disabled={isSubmitting}
      >
        <legend class="px-1 text-lg font-semibold text-ink-primary">
          Información básica
        </legend>

        <FormField
          id={fieldId('name')}
          label="Nombre completo"
          value={values.name}
          onInput={(value) => setScalar('name', value)}
          error={errors.name}
          required
          maxLength={80}
          autoComplete="name"
        />
        <FormField
          id={fieldId('headline')}
          label="Titular profesional"
          value={values.headline}
          onInput={(value) => setScalar('headline', value)}
          error={errors.headline}
          hint="Por ejemplo: Desarrolladora Frontend · Astro y TypeScript."
          required
          maxLength={120}
        />
        <FormField
          id={fieldId('location')}
          label="Ubicación"
          value={values.location}
          onInput={(value) => setScalar('location', value)}
          error={errors.location}
          maxLength={80}
          autoComplete="address-level2"
        />
        <FormField
          id={fieldId('photoUrl')}
          label="Foto de perfil (URL)"
          value={values.photoUrl}
          onInput={(value) => setScalar('photoUrl', value)}
          error={errors.photoUrl}
          type="url"
          inputMode="url"
          hint="Una URL http(s) o una ruta local que empiece con /. Dejalo vacío para usar tus iniciales."
        />
        <PhotoPreview name={values.name} photoUrl={values.photoUrl} />
      </fieldset>

      <fieldset
        class="surface-card space-y-4 p-6 sm:p-8"
        disabled={isSubmitting}
      >
        <legend class="px-1 text-lg font-semibold text-ink-primary">
          Presentación
        </legend>

        <FormField
          id={fieldId('about')}
          label="Acerca de vos"
          value={values.about}
          onInput={(value) => setScalar('about', value)}
          error={errors.about}
          multiline
          rows={6}
          maxLength={2000}
          showCounter
        />
      </fieldset>

      <fieldset
        class="surface-card space-y-4 p-6 sm:p-8"
        disabled={isSubmitting}
      >
        <legend class="px-1 text-lg font-semibold text-ink-primary">
          Experiencia
        </legend>

        <ExperienceEditor
          rows={values.experience}
          errors={errors}
          idPrefix={FIELD_ID_PREFIX}
          onChange={(experience) => {
            touch();
            setValues((current) => ({ ...current, experience }));
          }}
          onClearError={(key) =>
            setErrors((current) => omitErrorsFor(current, key))
          }
        />
      </fieldset>

      <fieldset
        class="surface-card space-y-4 p-6 sm:p-8"
        disabled={isSubmitting}
      >
        <legend class="px-1 text-lg font-semibold text-ink-primary">
          Formación
        </legend>

        <EducationEditor
          rows={values.education}
          errors={errors}
          idPrefix={FIELD_ID_PREFIX}
          onChange={(education) => {
            touch();
            setValues((current) => ({ ...current, education }));
          }}
          onClearError={(key) =>
            setErrors((current) => omitErrorsFor(current, key))
          }
        />
      </fieldset>

      <fieldset
        class="surface-card space-y-4 p-6 sm:p-8"
        disabled={isSubmitting}
      >
        <legend class="px-1 text-lg font-semibold text-ink-primary">
          Habilidades
        </legend>

        <SkillsEditor
          skills={values.skills}
          errors={errors}
          idPrefix={FIELD_ID_PREFIX}
          onChange={(skills) => {
            touch();
            setValues((current) => ({ ...current, skills }));
            setErrors((current) => omitErrorsFor(current, 'skills'));
          }}
        />
      </fieldset>

      <div aria-live="polite" class="min-h-0">
        {message && (
          <div
            ref={messageRef}
            tabIndex={-1}
            role={status === 'error' ? 'alert' : 'status'}
            class={
              status === 'error'
                ? 'rounded-lg border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700'
                : 'rounded-lg border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-700'
            }
          >
            <p class="font-semibold">{message}</p>
            {status === 'success' && (
              <p class="mt-1">
                <a
                  href={`/perfiles/${profile.id}`}
                  class="font-semibold underline"
                >
                  Ver mi perfil público
                </a>
              </p>
            )}
          </div>
        )}
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <button type="submit" class="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
        </button>
        <a href={`/perfiles/${profile.id}`} class="btn btn-secondary">
          Cancelar
        </a>
      </div>
    </form>
  );
}

export default ProfileEditForm;
