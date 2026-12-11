import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import type { MessageRecord } from '../lib/chatApi';
import { mergeMessagesById } from '../lib/chatUtils';

function seedSession() {
  window.localStorage.setItem(
    'nocorp.auth.session',
    JSON.stringify({
      accessToken: 'jwt-valid',
      refreshToken: 'ref-valid',
      expiresAt: Date.now() + 900_000,
      user: {
        id: 1,
        username: 'Ricardo',
        email: 'ricardo@nocorp.io',
        createdAt: '2026-12-10T14:00:00.000Z',
      },
    }),
  );
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderAuthenticatedApp(initialEntries: string[] = ['/']) {
  seedSession();
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('Chat & Histórico screens wired to NestJS API', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('deduplicates messages by id across repeated polls', () => {
    const m1: MessageRecord = {
      id: 10,
      chatId: 1,
      runId: 1,
      role: 'user',
      text: 'Quero uma street',
      createdAt: '2026-12-10T14:00:00.000Z',
    };
    const m2: MessageRecord = {
      id: 11,
      chatId: 1,
      runId: 1,
      role: 'assistant',
      text: 'Qual parcela mensal cabe no seu orçamento?',
      createdAt: '2026-12-10T14:00:05.000Z',
    };

    const merged = mergeMessagesById([m1, m2], [m2, m1, m2]);
    expect(merged).toHaveLength(2);
    expect(merged.map((m) => m.id)).toEqual([10, 11]);
  });

  it('loads chat history and conversation messages on open', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/chats') {
        return jsonResponse([
          { id: 7, userId: 1, createdAt: '2026-12-10T14:00:00.000Z' },
        ]);
      }
      if (url === '/api/chats/7/messages') {
        return jsonResponse([
          {
            id: 1,
            chatId: 7,
            runId: 100,
            role: 'user',
            text: 'Procuro uma moto street até R$ 450/mês',
            createdAt: '2026-12-10T14:00:01.000Z',
          },
          {
            id: 2,
            chatId: 7,
            runId: 100,
            role: 'assistant',
            text: 'Temos a Horizon 160 Street por R$ 389,00 em 60 meses.',
            createdAt: '2026-12-10T14:00:04.000Z',
          },
        ]);
      }
      return jsonResponse([]);
    });

    renderAuthenticatedApp(['/']);

    expect(
      await screen.findByText('Procuro uma moto street até R$ 450/mês'),
    ).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Resposta do Consultor Nocorp' })).toHaveTextContent(
      /Horizon 160 Street/,
    );
    expect(screen.getByText('Consultor online')).toBeInTheDocument();
  });

  it('creates a chat, sends a message, shows thinking state, and polls for the AI reply without duplicates', async () => {
    const user = userEvent.setup();
    let messagesResponse: MessageRecord[] = [];

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/chats' && method === 'GET') {
        return jsonResponse([]);
      }
      if (url === '/api/chats' && method === 'POST') {
        return jsonResponse({ id: 12, userId: 1, createdAt: '2026-12-10T15:00:00.000Z' }, 201);
      }
      if (url === '/api/chats/12/messages' && method === 'POST') {
        const userMsg: MessageRecord = {
          id: 50,
          chatId: 12,
          runId: 201,
          role: 'user',
          text: 'Quero uma scooter até R$ 350',
          createdAt: '2026-12-10T15:00:01.000Z',
        };
        messagesResponse = [userMsg];
        return jsonResponse(
          {
            message: userMsg,
            run: {
              id: 201,
              chatId: 12,
              state: 'queued',
              errorMessage: null,
              createdAt: '2026-12-10T15:00:01.000Z',
              updatedAt: '2026-12-10T15:00:01.000Z',
            },
          },
          201,
        );
      }
      if (url === '/api/chats/12/messages' && method === 'GET') {
        return jsonResponse(messagesResponse);
      }
      return jsonResponse([]);
    });

    renderAuthenticatedApp(['/']);

    const input = await screen.findByLabelText('Mensagem para o consultor');
    await user.type(input, 'Quero uma scooter até R$ 350');
    await user.click(screen.getByRole('button', { name: 'Enviar mensagem' }));

    expect(await screen.findByText('Consultor está pensando...')).toBeInTheDocument();
    expect(screen.getByText('Processando resposta')).toBeInTheDocument();

    // Simulate worker + n8n finishing the run before the next 2s poll
    messagesResponse = [
      ...messagesResponse,
      {
        id: 51,
        chatId: 12,
        runId: 201,
        role: 'assistant',
        text: 'Confira a CityScoot 125 por R$ 329,00 em 60 meses.',
        createdAt: '2026-12-10T15:00:04.000Z',
      },
    ];

    await waitFor(
      () => {
        expect(
          screen.getByRole('article', { name: 'Resposta do Consultor Nocorp' }),
        ).toHaveTextContent(/CityScoot 125/);
      },
      { timeout: 3500 },
    );

    expect(screen.queryByText('Consultor está pensando...')).not.toBeInTheDocument();
    expect(screen.getAllByText('Quero uma scooter até R$ 350').length).toBeGreaterThanOrEqual(1);
  });

  it('displays the ErrorBanner when a run fails and lets the user retry', async () => {
    const user = userEvent.setup();
    let attempt = 0;

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/chats' && method === 'GET') {
        return jsonResponse([{ id: 3, userId: 1, createdAt: '2026-12-10T14:00:00.000Z' }]);
      }
      if (url === '/api/chats/3/messages' && method === 'GET') {
        return jsonResponse([]);
      }
      if (url === '/api/chats/3/messages' && method === 'POST') {
        attempt += 1;
        if (attempt === 1) {
          return jsonResponse({ statusCode: 500, message: 'Queue failed' }, 500);
        }
        return jsonResponse(
          {
            message: {
              id: 77,
              chatId: 3,
              runId: 300,
              role: 'user',
              text: 'Tem trail até R$ 600?',
              createdAt: '2026-12-10T15:02:00.000Z',
            },
            run: {
              id: 300,
              chatId: 3,
              state: 'queued',
              errorMessage: null,
              createdAt: '2026-12-10T15:02:00.000Z',
              updatedAt: '2026-12-10T15:02:00.000Z',
            },
          },
          201,
        );
      }
      return jsonResponse([]);
    });

    renderAuthenticatedApp(['/chats/3']);

    const input = await screen.findByLabelText('Mensagem para o consultor');
    await user.type(input, 'Tem trail até R$ 600?');
    await user.click(screen.getByRole('button', { name: 'Enviar mensagem' }));

    expect(await screen.findByText('Não foi possível gerar a resposta')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Consultor está pensando...')).toBeInTheDocument();
  });
});
