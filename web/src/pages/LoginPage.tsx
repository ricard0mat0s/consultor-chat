import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { InputField } from '../components/InputField';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/authApi';

interface FieldErrors {
  email?: string;
  password?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!email.trim()) {
      errors.email = 'Informe seu e-mail.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      errors.email = 'Informe um e-mail válido.';
    }
    if (!password) {
      errors.password = 'Informe sua senha.';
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
      await login({ email, password });
      navigate('/', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message);
      } else {
        setFormError('Não foi possível entrar agora. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      heroTitle="Sua próxima moto começa com uma boa conversa."
      heroSubtitle="Tire dúvidas sobre consórcio, conte qual estilo de moto combina com você e quanto cabe no seu mês. Nossa IA indica opções reais do catálogo Nocorp."
      previewUserMessage="Procuro uma moto street com parcela de até R$ 450 por mês."
      previewAssistantMessage="Ótima escolha! No catálogo atual temos opções street que cabem no seu orçamento, com prazo e parcela exatos. Quer comparar os modelos disponíveis?"
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-form__header">
          <h2 className="auth-form__title">Entrar</h2>
          <p className="auth-form__subtitle">
            Acesse sua conta para continuar suas conversas com o consultor.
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
            autoComplete="current-password"
            placeholder="Digite sua senha"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={fieldErrors.password}
            disabled={isSubmitting}
          />
        </div>

        <Button type="submit" variant="primary" loading={isSubmitting} loadingText="Entrando...">
          Entrar
        </Button>

        <p className="auth-form__footer">
          <span>Ainda não tem conta?</span>
          <Link to="/cadastro" className="auth-form__link">
            Criar conta
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
