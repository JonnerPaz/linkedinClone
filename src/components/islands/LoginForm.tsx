import type { TargetedEvent } from 'preact';
import { useId, useState } from 'preact/hooks';
import { login } from '../../lib/client/authApi';
import { validateLoginInput } from '../../lib/shared/authValidation';
import type { FieldErrors } from '../../lib/shared/validation';
import { hasFieldErrors } from '../../lib/shared/validation';
import { FormField } from '../profiles/FormField';

export interface LoginFormProps {
  next?: string;
}

export function LoginForm({ next = '/app' }: LoginFormProps) {
  const baseId = useId();
  const emailId = `${baseId}-email`;
  const passwordId = `${baseId}-password`;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

    const fieldErrors = validateLoginInput({ email, password });
    if (hasFieldErrors(fieldErrors)) {
      setErrors(fieldErrors);
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setIsSubmitting(true);

    try {
      const result = await login({ email, password });
      if (!result.ok) {
        setErrors(result.fieldErrors);
        setFormError(result.message);
        return;
      }

      window.location.assign(next);
    } catch {
      setFormError('No se pudo iniciar sesión. Intenta nuevamente.');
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
      aria-label="Formulario de inicio de sesión"
    >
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
        autoComplete="current-password"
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
        {isSubmitting ? 'Entrando…' : 'Iniciar sesión'}
      </button>
    </form>
  );
}

export default LoginForm;
