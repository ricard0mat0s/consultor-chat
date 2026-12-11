import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import menuIcon from '../assets/icon-menu.svg';
import plusIcon from '../assets/icon-plus.svg';
import statusDotViolet from '../assets/status-dot-violet.svg';
import statusDot from '../assets/status-dot.svg';
import { Composer } from '../components/chat/Composer';
import { ErrorBanner } from '../components/chat/ErrorBanner';
import { HistorySidebar } from '../components/chat/HistorySidebar';
import { MessageBubble } from '../components/chat/MessageBubble';
import { ThinkingIndicator } from '../components/chat/ThinkingIndicator';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/authApi';
import {
  createChatApiClient,
  type ChatRecord,
  type MessageRecord,
  type RunRecord,
} from '../lib/chatApi';
import { deriveChatSummary, deriveRunUiState, mergeMessagesById } from '../lib/chatUtils';
import './ChatPage.css';

const POLL_INTERVAL_MS = 2000;

const STARTER_PROMPTS = [
  'Quero uma moto street com parcela de até R$ 450 por mês.',
  'Como funciona o consórcio de motos e o lance?',
  'Quais opções trail ou scooter vocês têm no catálogo?',
];

export function ChatPage() {
  const { user, accessToken, refreshSession, logout } = useAuth();
  const navigate = useNavigate();
  const { chatId: chatIdParam } = useParams<{ chatId?: string }>();

  const parsedRouteChatId = chatIdParam ? Number(chatIdParam) : null;
  const routeChatId =
    parsedRouteChatId !== null && Number.isInteger(parsedRouteChatId) && parsedRouteChatId > 0
      ? parsedRouteChatId
      : null;

  const initialRouteChatIdRef = useRef<number | null>(routeChatId);

  const accessTokenRef = useRef(accessToken);
  accessTokenRef.current = accessToken;

  const chatApi = useMemo(
    () =>
      createChatApiClient({
        getAccessToken: () => accessTokenRef.current,
        refreshAccessToken: refreshSession,
      }),
    [refreshSession],
  );

  const [chats, setChats] = useState<ChatRecord[]>([]);
  const [activeChatId, setActiveChatId] = useState<number | null>(routeChatId);
  const [messagesByChat, setMessagesByChat] = useState<Record<number, MessageRecord[]>>({});
  const [latestRunByChat, setLatestRunByChat] = useState<Record<number, RunRecord | null>>({});
  const [pendingRunByChat, setPendingRunByChat] = useState<Record<number, number | null>>({});
  const [errorByChat, setErrorByChat] = useState<Record<number, string | null>>({});

  const [draft, setDraft] = useState('');
  const [lastFailedText, setLastFailedText] = useState<string | null>(null);
  const [isLoadingChats, setIsLoadingChats] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isCreatingChat, setIsCreatingChat] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);

  // Sync URL param into activeChatId
  useEffect(() => {
    if (routeChatId !== null) {
      setActiveChatId(routeChatId);
    }
  }, [routeChatId]);

  const fetchChatMessages = useCallback(
    async (chatId: number, { showLoader = false } = {}) => {
      if (showLoader) setIsLoadingMessages(true);
      try {
        const result = await chatApi.getMessages(chatId);
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: mergeMessagesById(prev[chatId] ?? [], result.messages),
        }));

        if (result.latestRun) {
          setLatestRunByChat((prev) => ({ ...prev, [chatId]: result.latestRun }));
          if (result.latestRun.state === 'completed' || result.latestRun.state === 'failed') {
            setPendingRunByChat((prev) => ({ ...prev, [chatId]: null }));
          }
          if (result.latestRun.state === 'failed') {
            setErrorByChat((prev) => ({
              ...prev,
              [chatId]:
                result.latestRun?.errorMessage ||
                'O consultor está temporariamente indisponível. Envie novamente em alguns instantes.',
            }));
          } else {
            setErrorByChat((prev) => ({ ...prev, [chatId]: null }));
          }
        } else {
          // Clear pending run once an assistant reply for that run arrives
          setPendingRunByChat((prev) => {
            const pendingId = prev[chatId];
            if (
              pendingId !== null &&
              pendingId !== undefined &&
              result.messages.some((m) => m.role === 'assistant' && m.runId === pendingId)
            ) {
              return { ...prev, [chatId]: null };
            }
            return prev;
          });
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await logout();
          navigate('/login', { replace: true });
          return;
        }
        if (showLoader && error instanceof ApiError) {
          setErrorByChat((prev) => ({ ...prev, [chatId]: error.message }));
        }
      } finally {
        if (showLoader) setIsLoadingMessages(false);
      }
    },
    [chatApi, logout, navigate],
  );

  // Initial chat list load
  useEffect(() => {
    let cancelled = false;

    async function loadChats() {
      setIsLoadingChats(true);
      setListError(null);
      try {
        const list = await chatApi.listChats();
        if (cancelled) return;
        setChats(list);

        const initialId = initialRouteChatIdRef.current;
        if (initialId !== null && list.some((c) => c.id === initialId)) {
          setActiveChatId(initialId);
        } else if (list.length > 0) {
          setActiveChatId((prev) => prev ?? list[0].id);
        } else {
          setActiveChatId((prev) => prev ?? null);
        }

        // Hydrate recent chats' message summaries in background for History previews
        const previewTargets = list.slice(0, 6);
        await Promise.all(
          previewTargets.map((chat) =>
            chatApi
              .getMessages(chat.id)
              .then((res) => {
                if (cancelled) return;
                setMessagesByChat((prev) => ({
                  ...prev,
                  [chat.id]: mergeMessagesById(prev[chat.id] ?? [], res.messages),
                }));
                if (res.latestRun) {
                  setLatestRunByChat((prev) => ({ ...prev, [chat.id]: res.latestRun }));
                }
              })
              .catch(() => {
                // Non-blocking for sidebar preview hydration
              }),
          ),
        );
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          await logout();
          navigate('/login', { replace: true });
          return;
        }
        setListError(
          error instanceof ApiError
            ? error.message
            : 'Não foi possível carregar suas conversas.',
        );
      } finally {
        if (!cancelled) setIsLoadingChats(false);
      }
    }

    void loadChats();
    return () => {
      cancelled = true;
    };
  }, [chatApi, logout, navigate]);

  // Load messages + 2-second polling for active chat
  useEffect(() => {
    if (activeChatId === null) return;

    void fetchChatMessages(activeChatId, {
      showLoader: !(messagesByChat[activeChatId]?.length),
    });

    const intervalId = window.setInterval(() => {
      void fetchChatMessages(activeChatId);
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChatId, fetchChatMessages]);

  const activeMessages = useMemo(
    () => (activeChatId !== null ? (messagesByChat[activeChatId] ?? []) : []),
    [activeChatId, messagesByChat],
  );
  const activeLatestRun = activeChatId !== null ? (latestRunByChat[activeChatId] ?? null) : null;
  const activePendingRunId = activeChatId !== null ? (pendingRunByChat[activeChatId] ?? null) : null;
  const activeError = activeChatId !== null ? (errorByChat[activeChatId] ?? null) : listError;

  const runUiState = deriveRunUiState(
    activeMessages,
    activeLatestRun,
    activePendingRunId,
    Boolean(activeError),
  );

  // Keep latest message / thinking / error in view
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeMessages.length, runUiState, activeChatId]);

  const chatSummaries = useMemo(
    () =>
      chats.map((chat) => {
        const msgs = messagesByChat[chat.id];
        const runState = deriveRunUiState(
          msgs ?? [],
          latestRunByChat[chat.id] ?? null,
          pendingRunByChat[chat.id] ?? null,
          false,
        );
        return deriveChatSummary(chat, msgs, runState === 'thinking');
      }),
    [chats, latestRunByChat, messagesByChat, pendingRunByChat],
  );

  const activeSummary = useMemo(
    () => chatSummaries.find((s) => s.chatId === activeChatId) ?? null,
    [activeChatId, chatSummaries],
  );

  const handleSelectChat = useCallback(
    (chatId: number) => {
      setActiveChatId(chatId);
      setMobileHistoryOpen(false);
      navigate(`/chats/${chatId}`);
    },
    [navigate],
  );

  const handleNewChat = useCallback(async () => {
    setIsCreatingChat(true);
    setListError(null);
    try {
      const created = await chatApi.createChat();
      setChats((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      setMessagesByChat((prev) => ({ ...prev, [created.id]: [] }));
      setActiveChatId(created.id);
      setMobileHistoryOpen(false);
      navigate(`/chats/${created.id}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await logout();
        navigate('/login', { replace: true });
        return;
      }
      setListError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível iniciar uma nova conversa.',
      );
    } finally {
      setIsCreatingChat(false);
    }
  }, [chatApi, logout, navigate]);

  const sendMessageText = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isSending) return;

      setIsSending(true);
      setLastFailedText(null);
      setListError(null);

      let targetChatId = activeChatId;
      try {
        if (targetChatId === null) {
          const created = await chatApi.createChat();
          targetChatId = created.id;
          setChats((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
          setActiveChatId(created.id);
          navigate(`/chats/${created.id}`, { replace: true });
        }

        setErrorByChat((prev) => ({ ...prev, [targetChatId!]: null }));
        setDraft('');

        const result = await chatApi.sendMessage(targetChatId, trimmed);
        setMessagesByChat((prev) => ({
          ...prev,
          [targetChatId!]: mergeMessagesById(prev[targetChatId!] ?? [], [result.message]),
        }));
        setLatestRunByChat((prev) => ({ ...prev, [targetChatId!]: result.run }));
        setPendingRunByChat((prev) => ({ ...prev, [targetChatId!]: result.run.id }));
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await logout();
          navigate('/login', { replace: true });
          return;
        }
        setLastFailedText(trimmed);
        const msg =
          error instanceof ApiError
            ? error.message
            : 'O consultor está temporariamente indisponível. Envie novamente em alguns instantes.';
        if (targetChatId !== null) {
          setErrorByChat((prev) => ({ ...prev, [targetChatId!]: msg }));
        } else {
          setListError(msg);
        }
      } finally {
        setIsSending(false);
      }
    },
    [activeChatId, chatApi, isSending, logout, navigate],
  );

  const handleRetryLastMessage = useCallback(() => {
    const fallbackLastUserMsg = [...activeMessages].reverse().find((m) => m.role === 'user')?.text;
    const textToRetry = lastFailedText ?? fallbackLastUserMsg;
    if (textToRetry) {
      void sendMessageText(textToRetry);
    }
  }, [activeMessages, lastFailedText, sendMessageText]);

  const handleLogout = useCallback(async () => {
    await logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

  const headerTitle = activeSummary?.title ?? 'Nova conversa';
  const isProcessing = runUiState === 'thinking';

  return (
    <div className="chat-shell">
      <HistorySidebar
        summaries={chatSummaries}
        activeChatId={activeChatId}
        user={user}
        isLoadingChats={isLoadingChats}
        isCreatingChat={isCreatingChat}
        mobileOpen={mobileHistoryOpen}
        onSelectChat={handleSelectChat}
        onNewChat={() => void handleNewChat()}
        onCloseMobile={() => setMobileHistoryOpen(false)}
        onLogout={() => void handleLogout()}
      />

      <main className="chat-main">
        {/* Desktop Header (matches Chat & Histórico — Desktop 13:94 / 13:191) */}
        <header className="chat-header chat-header--desktop">
          <h1 className="chat-header__title">{headerTitle}</h1>
          <div
            className={`chat-status-pill ${
              isProcessing ? 'chat-status-pill--processing' : 'chat-status-pill--online'
            }`}
          >
            <img
              src={isProcessing ? statusDotViolet : statusDot}
              alt=""
              width={7}
              height={7}
              aria-hidden="true"
            />
            <span>{isProcessing ? 'Processando resposta' : 'Consultor online'}</span>
          </div>
        </header>

        {/* Mobile Header (matches Chat — Mobile 13:272) */}
        <header className="chat-header chat-header--mobile">
          <div className="chat-header__mobile-left">
            <button
              type="button"
              className="chat-header__icon-btn"
              onClick={() => setMobileHistoryOpen(true)}
              aria-label="Abrir histórico de conversas"
            >
              <img src={menuIcon} alt="" width={20} height={20} aria-hidden="true" />
            </button>
            <div className="chat-header__mobile-titles">
              <span className="chat-header__mobile-title">{headerTitle}</span>
              <span
                className={`chat-header__mobile-subtitle ${
                  isProcessing ? 'chat-header__mobile-subtitle--processing' : ''
                }`}
              >
                {isProcessing ? 'Processando resposta…' : 'Consultor Nocorp'}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="chat-header__new-icon-btn"
            onClick={() => void handleNewChat()}
            disabled={isCreatingChat}
            aria-label="Nova conversa"
          >
            <img src={plusIcon} alt="" width={16} height={16} aria-hidden="true" />
          </button>
        </header>

        {/* Conversation Thread */}
        <section className="chat-thread-area" aria-label="Mensagens da conversa">
          <div className="chat-thread">
            {isLoadingMessages && activeMessages.length === 0 ? (
              <div className="chat-empty-state">
                <ThinkingIndicator label="Carregando histórico da conversa..." />
              </div>
            ) : activeMessages.length === 0 && !activeError ? (
              <div className="chat-empty-state">
                <h2 className="chat-empty-state__title">
                  Como posso ajudar no seu consórcio de moto?
                </h2>
                <p className="chat-empty-state__copy">
                  Conte qual categoria você prefere (street, trail, scooter) e quanto cabe por mês no
                  seu orçamento para receber opções reais do catálogo Nocorp.
                </p>
                <div className="chat-starters">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="chat-starter-chip"
                      onClick={() => void sendMessageText(prompt)}
                      disabled={isSending}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {activeMessages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))}

                {runUiState === 'failed' && (
                  <ErrorBanner
                    message={
                      activeError ??
                      'O consultor está temporariamente indisponível. Envie novamente em alguns instantes.'
                    }
                    onRetry={
                      lastFailedText || activeMessages.some((m) => m.role === 'user')
                        ? handleRetryLastMessage
                        : undefined
                    }
                    retryDisabled={isSending}
                  />
                )}

                {runUiState === 'thinking' && <ThinkingIndicator />}
              </>
            )}
            <div ref={threadEndRef} />
          </div>
        </section>

        {/* Bottom Composer */}
        <div className="chat-composer-bar">
          <Composer
            value={draft}
            onChange={setDraft}
            onSubmit={() => void sendMessageText(draft)}
            sending={isSending}
          />
        </div>
      </main>
    </div>
  );
}
