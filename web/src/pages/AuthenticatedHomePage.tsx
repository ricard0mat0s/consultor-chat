import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import statusDot from '../assets/status-dot.svg';
import { BrandMark } from '../components/BrandMark';
import { Button } from '../components/Button';
import { useAuth } from '../context/AuthContext';
import './AuthenticatedHomePage.css';

export function AuthenticatedHomePage() {
  const { user, logout, refreshSession } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function handleRefresh() {
    setIsRefreshing(true);
    setStatusMessage(null);
    try {
      await refreshSession();
      setStatusMessage('Sessão renovada com sucesso.');
    } catch {
      navigate('/login', { replace: true });
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="auth-home">
      <header className="auth-home__header">
        <BrandMark />
        <div className="auth-home__pill">
          <img src={statusDot} alt="" width={7} height={7} aria-hidden="true" />
          <span>Autenticado</span>
        </div>
      </header>

      <main className="auth-home__main">
        <section className="auth-home__card">
          <h1 className="auth-home__title">Olá, {user?.username}</h1>
          <p className="auth-home__copy">
            Sua sessão está ativa e conectada à API NestJS ({user?.email}). As telas de Chat e
            Histórico entrarão nesta área na próxima etapa.
          </p>

          {statusMessage && (
            <p className="auth-home__status" role="status">
              {statusMessage}
            </p>
          )}

          <div className="auth-home__actions">
            <Button
              variant="secondary"
              onClick={handleRefresh}
              loading={isRefreshing}
              loadingText="Renovando..."
            >
              Renovar token
            </Button>
            <Button
              variant="primary"
              onClick={handleLogout}
              loading={isLoggingOut}
              loadingText="Saindo..."
            >
              Sair da conta
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
