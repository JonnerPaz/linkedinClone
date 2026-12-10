import type { TargetedEvent } from 'preact';
import { useId, useState } from 'preact/hooks';
import { register as registerAccount } from '../../lib/client/authApi';
import { validateRegisterInput } from '../../lib/shared/authValidation';
import type { FieldErrors } from '../../lib/shared/validation';
import { hasFieldErrors } from '../../lib/shared/validation';
import { FormField } from '../profiles/FormField';

export interface RegisterFormProps {
  next?: string;
}

export function RegisterForm({ next = '/app' }: RegisterFormProps) {
  const baseId = useId();
  const nameId = `${baseId}-name`;
  const emailId = `${baseId}-email`;
  const passwordId = `${baseId}-password`;
  const confirmId = `${baseId}-confirm-password`;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(
    event: TargetedEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const fieldErrors = validateRegisterInput({ name, email, password });
    if (password !== confirmPassword) {
      fieldErrors.confirmPassword = 'Las contraseñas no coinciden.';
    }

    if (hasFieldErrors(fieldErrors)) {
      setErrors(fieldErrors);
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setIsSubmitting(true);

    try {
      const result = await registerAccount({ name, email, password });
      if (!result.ok) {
        setErrors(result.fieldErrors);
        setFormError(result.message);
        return;
      }

      window.location.assign(next);
    } catch {
      setFormError('No se pudo crear la cuenta. Intenta nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      class="mt-6 space-y-4"
      noValidate
      onSubmit={handleSubmit}
      aria-busy={isSubmitting ? 'true' : 'false'}
      aria-label="Formulario de registro"
    >
      <FormField
        id={nameId}
        label="Nombre completo"
        value={name}
        onInput={setName}
        error={errors.name}
        autoComplete="name"
        required
        maxLength={80}
        disabled={isSubmitting}
      />

      <FormField
        id={emailId}
        label="Email"
        type="email"
        value={email}
        onInput={setEmail}
        error={errors.email}
        autoComplete="email"
        required
        maxLength={254}
        disabled={isSubmitting}
      />

      <FormField
        id={passwordId}
        label="Contraseña"
        type="password"
        value={password}
        onInput={setPassword}
        error={errors.password}
        hint="Mínimo 8 caracteres."
        autoComplete="new-password"
        required
        maxLength={72}
        disabled={isSubmitting}
      />

      <FormField
        id={confirmId}
        label="Confirmar contraseña"
        type="password"
        value={confirmPassword}
        onInput={setConfirmPassword}
        error={errors.confirmPassword}
        autoComplete="new-password"
        required
        maxLength={72}
        disabled={isSubmitting}
      />

      {formError && (
        <p
          role="alert"
          class="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700"
        >
          {formError}
        </p>
      )}

      <button
        type="submit"
        class="btn btn-primary w-full"
        disabled={isSubmitting}
      >
        {isSubmitting ? 'Creando cuenta…' : 'Crear cuenta'}
      </button>
    </form>
  );
}

export default RegisterForm;
