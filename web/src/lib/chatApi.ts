import { ApiError } from './authApi';

export type Sender = 'user' | 'assistant';

export type RunStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface ChatRecord {
  id: number;
  userId: number;
  createdAt: string;
}

export interface RunRecord {
  id: number;
  chatId: number;
  state: RunStatus;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: number;
  chatId: number;
  runId: number;
  role: Sender;
  text: string;
  createdAt: string;
}

export interface SendMessageResult {
  message: MessageRecord;
  run: RunRecord;
}

export interface GetMessagesResult {
  messages: MessageRecord[];
  latestRun: RunRecord | null;
}

export interface ChatApiClientOptions {
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<string | null>;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '');

interface NestErrorBody {
  statusCode?: number;
  message?: string | string[];
}

function mapChatError(status: number, rawMessage?: string | string[]): string {
  const first = Array.isArray(rawMessage) ? rawMessage[0] : rawMessage;
  const normalized = (first ?? '').toLowerCase();

  if (status === 401) {
    return 'Sua sessão expirou. Entre novamente para continuar.';
  }
  if (status === 404 || normalized.includes('chat not found')) {
    return 'Esta conversa não foi encontrada ou não pertence à sua conta.';
  }
  if (status === 400) {
    return 'Escreva uma mensagem válida antes de enviar.';
  }
  if (status >= 500) {
    return 'O consultor está temporariamente indisponível. Tente enviar novamente em alguns instantes.';
  }
  return 'Não foi possível concluir a solicitação. Tente novamente.';
}

function normalizeMessagesPayload(data: unknown): GetMessagesResult {
  if (Array.isArray(data)) {
    return {
      messages: data as MessageRecord[],
      latestRun: null,
    };
  }

  if (data && typeof data === 'object' && 'messages' in data) {
    const record = data as {
      messages?: unknown;
      latestRun?: RunRecord | null;
      run?: RunRecord | null;
    };
    return {
      messages: Array.isArray(record.messages) ? (record.messages as MessageRecord[]) : [],
      latestRun: record.latestRun ?? record.run ?? null,
    };
  }

  return { messages: [], latestRun: null };
}

export function createChatApiClient(options: ChatApiClientOptions) {
  async function authedFetch<T>(path: string, init: RequestInit = {}, allowRetry = true): Promise<T> {
    const token = options.getAccessToken();
    let response: Response;

    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init.headers ?? {}),
        },
      });
    } catch {
      throw new ApiError(
        'Não foi possível alcançar a API. Verifique se o backend NestJS está em execução.',
        0,
      );
    }

    if (response.status === 401 && allowRetry) {
      const nextToken = await options.refreshAccessToken().catch(() => null);
      if (nextToken) {
        return authedFetch<T>(
          path,
          {
            ...init,
            headers: {
              ...(init.headers ?? {}),
              Authorization: `Bearer ${nextToken}`,
            },
          },
          false,
        );
      }
    }

    if (!response.ok) {
      let body: NestErrorBody | undefined;
      try {
        body = (await response.json()) as NestErrorBody;
      } catch {
        body = undefined;
      }
      throw new ApiError(mapChatError(response.status, body?.message), response.status);
    }

    return (await response.json()) as T;
  }

  return {
    listChats(): Promise<ChatRecord[]> {
      return authedFetch<ChatRecord[]>('/chats', { method: 'GET' });
    },

    createChat(): Promise<ChatRecord> {
      return authedFetch<ChatRecord>('/chats', { method: 'POST' });
    },

    getChat(chatId: number): Promise<ChatRecord> {
      return authedFetch<ChatRecord>(`/chats/${chatId}`, { method: 'GET' });
    },

    async getMessages(chatId: number): Promise<GetMessagesResult> {
      const raw = await authedFetch<unknown>(`/chats/${chatId}/messages`, { method: 'GET' });
      return normalizeMessagesPayload(raw);
    },

    sendMessage(chatId: number, text: string): Promise<SendMessageResult> {
      return authedFetch<SendMessageResult>(`/chats/${chatId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
    },
  };
}
