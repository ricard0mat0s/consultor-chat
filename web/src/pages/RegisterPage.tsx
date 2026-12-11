import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { InputField } from '../components/InputField';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/authApi';

interface FieldErrors {
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage() {
  const { registerAndLogin } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!username.trim()) {
      errors.username = 'Informe seu nome de usuário.';
    }
    if (!email.trim()) {
      errors.email = 'Informe seu e-mail.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      errors.email = 'Informe um e-mail válido.';
    }
    if (!password) {
      errors.password = 'Crie uma senha.';
    } else if (password.length < 6) {
      errors.password = 'A senha deve ter pelo menos 6 caracteres.';
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'Confirme sua senha.';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'As senhas não coincidem.';
    }
    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      await registerAndLogin({ username, email, password });
      navigate('/', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message);
      } else {
        setFormError('Não foi possível criar sua conta agora. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      heroTitle="Planeje seu consórcio sem surpresas."
      heroSubtitle="Compare categorias como street, trail e scooter com transparência total sobre prazo e valor de parcela — no seu ritmo e com histórico salvo."
      previewUserMessage="Nunca fiz consórcio antes. Como funciona a parcela?"
      previewAssistantMessage="Sem problema! Eu explico cada etapa de forma simples e só recomendo motos cadastradas no nosso catálogo, sempre com valores reais."
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-form__header">
          <h2 className="auth-form__title">Criar conta</h2>
          <p className="auth-form__subtitle">
            Preencha seus dados para começar a conversar com o consultor.
          </p>
        </div>

        {formError && (
          <div className="auth-form__alert" role="alert">
            <svg
              className="auth-form__alert-icon"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.8" />
              <path d="M12 8v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="12" cy="16.5" r="1" fill="currentColor" />
            </svg>
            <span>{formError}</span>
          </div>
        )}

        <div className="auth-form__fields">
          <InputField
            label="Nome de usuário"
            type="text"
            name="username"
            autoComplete="name"
            placeholder="Como prefere ser chamado"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              if (fieldErrors.username) setFieldErrors((prev) => ({ ...prev, username: undefined }));
            }}
            error={fieldErrors.username}
            disabled={isSubmitting}
          />

          <InputField
            label="E-mail"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }}
            error={fieldErrors.email}
            disabled={isSubmitting}
          />

          <InputField
            label="Senha"
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder="Mínimo de 6 caracteres"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={fieldErrors.password}
            disabled={isSubmitting}
          />

          <InputField
            label="Confirmar senha"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Repita sua senha"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }
            }}
            error={fieldErrors.confirmPassword}
            disabled={isSubmitting}
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          loading={isSubmitting}
          loadingText="Criando conta..."
        >
          Criar conta
        </Button>

        <p className="auth-form__footer">
          <span>Já possui uma conta?</span>
          <Link to="/login" className="auth-form__link">
            Entrar
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
