import closeIcon from '../../assets/icon-close.svg';
import logoutIcon from '../../assets/icon-logout.svg';
import plusIcon from '../../assets/icon-plus.svg';
import nocorpLogoSm from '../../assets/nocorp-logo-sm.svg';
import type { PublicUser } from '../../lib/authApi';
import type { ChatSummary } from '../../lib/chatUtils';
import { HistoryItem } from './HistoryItem';
import './HistorySidebar.css';

interface HistorySidebarProps {
  summaries: ChatSummary[];
  activeChatId: number | null;
  user: PublicUser | null;
  isLoadingChats: boolean;
  isCreatingChat: boolean;
  mobileOpen: boolean;
  onSelectChat: (chatId: number) => void;
  onNewChat: () => void;
  onCloseMobile: () => void;
  onLogout: () => void;
}

export function HistorySidebar({
  summaries,
  activeChatId,
  user,
  isLoadingChats,
  isCreatingChat,
  mobileOpen,
  onSelectChat,
  onNewChat,
  onCloseMobile,
  onLogout,
}: HistorySidebarProps) {
  const initial = (user?.username?.trim()[0] ?? 'N').toUpperCase();

  return (
    <aside
      className={`history-sidebar ${mobileOpen ? 'history-sidebar--mobile-open' : ''}`}
      aria-label="Histórico de conversas"
    >
      <div className="history-sidebar__top">
        <div className="history-sidebar__brand-row">
          <img
            src={nocorpLogoSm}
            alt="Nocorp"
            width={105}
            height={20}
            className="history-sidebar__logo"
          />
          <button
            type="button"
            className="history-sidebar__close"
            onClick={onCloseMobile}
            aria-label="Fechar histórico"
          >
            <img src={closeIcon} alt="" width={20} height={20} aria-hidden="true" />
          </button>
        </div>

        <h2 className="history-sidebar__mobile-title">Suas conversas</h2>

        <button
          type="button"
          className="history-sidebar__new-btn"
          onClick={onNewChat}
          disabled={isCreatingChat}
        >
          <img src={plusIcon} alt="" width={16} height={16} aria-hidden="true" />
          <span>{isCreatingChat ? 'Criando...' : 'Nova conversa'}</span>
        </button>

        <div className="history-sidebar__list-section">
          <p className="history-sidebar__section-label">Histórico</p>

          <div className="history-sidebar__list" role="navigation" aria-label="Conversas anteriores">
            {isLoadingChats && summaries.length === 0 ? (
              <p className="history-sidebar__empty">Carregando conversas…</p>
            ) : summaries.length === 0 ? (
              <p className="history-sidebar__empty">
                Nenhuma conversa ainda. Clique em Nova conversa para começar.
              </p>
            ) : (
              summaries.map((item) => (
                <HistoryItem
                  key={item.chatId}
                  title={item.title}
                  preview={item.preview}
                  timeLabel={item.timeLabel}
                  active={item.chatId === activeChatId}
                  onClick={() => onSelectChat(item.chatId)}
                />
              ))
            )}
          </div>
        </div>
      </div>

      <div className="history-sidebar__footer">
        <div className="history-sidebar__user">
          <div className="history-sidebar__avatar" aria-hidden="true">
            {initial}
          </div>
          <div className="history-sidebar__user-info">
            <span className="history-sidebar__username">{user?.username ?? 'Usuário'}</span>
            <span className="history-sidebar__email">{user?.email ?? ''}</span>
          </div>
        </div>

        <button
          type="button"
          className="history-sidebar__logout"
          onClick={onLogout}
          aria-label="Sair da conta"
          title="Sair da conta"
        >
          <img src={logoutIcon} alt="" width={18} height={18} aria-hidden="true" />
          <span className="history-sidebar__logout-text">Sair</span>
        </button>
      </div>
    </aside>
  );
}
