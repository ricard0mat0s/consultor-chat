import { UnrecoverableError } from 'bullmq';
import { vi } from 'vitest';
import { Sender } from '../generated/prisma/client.js';
import { N8nClient } from './n8n.client.js';
import type { N8nRequest } from './worker.types.js';

describe('N8nClient', () => {
  const originalWebhookUrl = process.env.N8N_WEBHOOK_URL;
  const requestBody: N8nRequest = {
    messages: [{ role: Sender.user, text: 'Quero uma moto trail ate 600 reais' }],
    motos: [
      {
        nome: 'Cerrado Adv 300',
        categoria: 'trail',
        prazo: 72,
        valorParcela: 579.9,
      },
    ],
  };

  beforeEach(() => {
    process.env.N8N_WEBHOOK_URL = 'http://localhost:5678/webhook/chat-run';
  });

  afterEach(() => {
    if (originalWebhookUrl === undefined) {
      delete process.env.N8N_WEBHOOK_URL;
    } else {
      process.env.N8N_WEBHOOK_URL = originalWebhookUrl;
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('should POST messages and motos to N8N_WEBHOOK_URL and return trimmed reply text', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ text: '  Recomendo a Cerrado Adv 300.  ' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new N8nClient();
    const reply = await client.generateReply(requestBody);

    expect(reply).toBe('Recomendo a Cerrado Adv 300.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:5678/webhook/chat-run');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(init.body).toBe(JSON.stringify(requestBody));
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('should accept n8n array response shape [{ text }]', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ text: 'Resposta em lista' }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new N8nClient();
    const reply = await client.generateReply(requestBody);

    expect(reply).toBe('Resposta em lista');
  });

  it('should throw UnrecoverableError when N8N_WEBHOOK_URL is not configured', async () => {
    delete process.env.N8N_WEBHOOK_URL;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const client = new N8nClient();

    await expect(client.generateReply(requestBody)).rejects.toThrow(
      UnrecoverableError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('should throw UnrecoverableError on non-retryable 4xx responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('Bad Request', { status: 400 }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new N8nClient();

    await expect(client.generateReply(requestBody)).rejects.toThrow(
      UnrecoverableError,
    );
  });

  it('should throw a retryable Error (not UnrecoverableError) on 5xx responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('Internal Error', { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new N8nClient();

    const error = await client
      .generateReply(requestBody)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(UnrecoverableError);
  });

  it('should throw a retryable Error on 429 Too Many Requests', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('Rate limited', { status: 429 }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new N8nClient();

    const error = await client
      .generateReply(requestBody)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(UnrecoverableError);
  });

  it('should throw UnrecoverableError when n8n returns an empty or invalid reply body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ text: '   ' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new N8nClient();

    await expect(client.generateReply(requestBody)).rejects.toThrow(
      UnrecoverableError,
    );
  });

  it('should propagate network/timeout failures as retryable Errors', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(
        new DOMException('The operation timed out', 'TimeoutError'),
      );
    vi.stubGlobal('fetch', fetchMock);

    const client = new N8nClient();

    const error = await client
      .generateReply(requestBody)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(UnrecoverableError);
  });
});
