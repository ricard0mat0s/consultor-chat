import alertIcon from '../../assets/icon-alert.svg';
import './ErrorBanner.css';

interface ErrorBannerProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryDisabled?: boolean;
}

export function ErrorBanner({
  title = 'Não foi possível gerar a resposta',
  message = 'O consultor está temporariamente indisponível. Envie novamente em alguns instantes.',
  onRetry,
  retryDisabled = false,
}: ErrorBannerProps) {
  return (
    <div className="chat-error-banner" role="alert">
      <img
        src={alertIcon}
        alt=""
        width={20}
        height={20}
        className="chat-error-banner__icon"
        aria-hidden="true"
      />
      <div className="chat-error-banner__body">
        <p className="chat-error-banner__title">{title}</p>
        <p className="chat-error-banner__message">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          className="chat-error-banner__retry"
          onClick={onRetry}
          disabled={retryDisabled}
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}
