import type { ReactNode } from 'react';
import statusDot from '../assets/status-dot.svg';
import { BrandMark } from './BrandMark';
import './AuthLayout.css';

interface AuthLayoutProps {
  heroTitle: string;
  heroSubtitle: string;
  previewUserMessage: string;
  previewAssistantMessage: string;
  children: ReactNode;
}

export function AuthLayout({
  heroTitle,
  heroSubtitle,
  previewUserMessage,
  previewAssistantMessage,
  children,
}: AuthLayoutProps) {
  return (
    <div className="auth-layout">
      {/* Mobile top bar (matches Login — Mobile & Cadastro — Mobile) */}
      <header className="auth-layout__mobile-header">
        <BrandMark />
      </header>

      {/* Desktop editorial brand panel (matches Login — Desktop & Cadastro — Desktop) */}
      <aside className="auth-layout__brand-panel" aria-label="Apresentação do Consultor de Consórcio">
        <BrandMark />

        <div className="auth-layout__hero">
          <h1 className="auth-layout__hero-title">{heroTitle}</h1>
          <p className="auth-layout__hero-sub">{heroSubtitle}</p>
        </div>

        <div className="auth-layout__preview" aria-label="Exemplo de conversa com o consultor">
          <div className="auth-layout__preview-user-row">
            <div className="auth-layout__preview-user-bubble">{previewUserMessage}</div>
          </div>

          <div className="auth-layout__preview-ai-card">
            <div className="auth-layout__preview-ai-header">
              <img
                src={statusDot}
                alt=""
                width={7}
                height={7}
                className="auth-layout__status-dot"
                aria-hidden="true"
              />
              <span className="auth-layout__preview-ai-name">Consultor Nocorp</span>
            </div>
            <p className="auth-layout__preview-ai-text">{previewAssistantMessage}</p>
          </div>
        </div>
      </aside>

      {/* Main auth form workspace */}
      <main className="auth-layout__workspace">
        <div className="auth-layout__card">{children}</div>
      </main>
    </div>
  );
}
