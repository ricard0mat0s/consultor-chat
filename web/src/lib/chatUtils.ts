import type { ChatRecord, MessageRecord, RunRecord } from './chatApi';

export interface ChatSummary {
  chatId: number;
  title: string;
  preview: string;
  timeLabel: string;
}

export type ChatRunUiState = 'idle' | 'thinking' | 'failed';

/**
 * Deduplicates messages by `message.id` and returns a stable chronological list.
 * Guarantees no duplicates across 2s polling, retries, or multiple open browser tabs.
 */
export function mergeMessagesById(
  existing: MessageRecord[],
  incoming: MessageRecord[],
): MessageRecord[] {
  const byId = new Map<number, MessageRecord>();
  for (const msg of existing) {
    byId.set(msg.id, msg);
  }
  for (const msg of incoming) {
    byId.set(msg.id, msg);
  }

  return Array.from(byId.values()).sort((a, b) => {
    const timeDiff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    if (Number.isFinite(timeDiff) && timeDiff !== 0) return timeDiff;
    return a.id - b.id;
  });
}

function truncateText(value: string, maxLength: number): string {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

export function formatRelativeTimePtBr(isoDate: string, nowMs: number = Date.now()): string {
  const timestamp = Date.parse(isoDate);
  if (!Number.isFinite(timestamp)) return '';

  const diffMs = Math.max(0, nowMs - timestamp);
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 2) return 'Agora';

  const target = new Date(timestamp);
  const now = new Date(nowMs);

  const sameDay =
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate();

  if (sameDay) {
    return target.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    target.getFullYear() === yesterday.getFullYear() &&
    target.getMonth() === yesterday.getMonth() &&
    target.getDate() === yesterday.getDate();

  if (isYesterday) return 'Ontem';

  const diffDays = Math.floor(diffMs / 86_400_000);
  if (diffDays < 7) {
    const weekday = target.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    return weekday.charAt(0).toUpperCase() + weekday.slice(1);
  }

  const day = String(target.getDate()).padStart(2, '0');
  const month = target.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  return `${day} ${month.charAt(0).toUpperCase() + month.slice(1)}`;
}

export function deriveChatSummary(
  chat: ChatRecord,
  messages: MessageRecord[] | undefined,
  isThinking = false,
): ChatSummary {
  const list = messages ?? [];
  const firstUserMessage = list.find((m) => m.role === 'user');
  const lastMessage = list[list.length - 1];

  const title = firstUserMessage
    ? truncateText(firstUserMessage.text, 34)
    : `Nova conversa`;

  let preview = 'Envie uma mensagem para começar';
  if (isThinking) {
    preview = 'Consultor está pensando…';
  } else if (lastMessage) {
    preview = truncateText(lastMessage.text, 52);
  }

  const timeSource = lastMessage?.createdAt ?? chat.createdAt;

  return {
    chatId: chat.id,
    title,
    preview,
    timeLabel: formatRelativeTimePtBr(timeSource),
  };
}

export function deriveRunUiState(
  messages: MessageRecord[],
  latestRun: RunRecord | null,
  pendingRunId: number | null,
  hasSendError: boolean,
): ChatRunUiState {
  if (hasSendError) return 'failed';

  if (latestRun) {
    if (latestRun.state === 'failed') return 'failed';
    if (latestRun.state === 'queued' || latestRun.state === 'processing') {
      const answered = messages.some(
        (m) => m.role === 'assistant' && m.runId === latestRun.id,
      );
      return answered ? 'idle' : 'thinking';
    }
    return 'idle';
  }

  if (pendingRunId !== null) {
    const answered = messages.some(
      (m) => m.role === 'assistant' && m.runId === pendingRunId,
    );
    return answered ? 'idle' : 'thinking';
  }

  return 'idle';
}
