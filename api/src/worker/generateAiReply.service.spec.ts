import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { RunStatus, Sender } from '../generated/prisma/client.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MessagesService } from '../messages/messages.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RunsService } from '../runs/runs.service.js';
import { GenerateAiReplyService } from './generateAiReply.service.js';
import { MotosService } from './motos.service.js';
import { N8nClient } from './n8n.client.js';

describe('GenerateAiReplyService', () => {
  let service: GenerateAiReplyService;
  let mockTx: Prisma.TransactionClient;
  let prisma: {
    $transaction: ReturnType<typeof vi.fn>;
  };
  let runsService: {
    markProcessing: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    markCompleted: ReturnType<typeof vi.fn>;
  };
  let messagesService: {
    findByChatId: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };
  let motosService: {
    findAll: ReturnType<typeof vi.fn>;
  };
  let n8nClient: {
    generateReply: ReturnType<typeof vi.fn>;
  };

  const mockProcessingRun = {
    id: 20,
    chatId: 10,
    state: RunStatus.processing,
    errorMessage: null,
    createdAt: new Date('2026-12-11T12:00:00.000Z'),
    updatedAt: new Date('2026-12-11T12:00:01.000Z'),
  };

  const mockMessages = [
    {
      id: 1,
      chatId: 10,
      runId: 19,
      role: Sender.user,
      text: 'Oi, quero saber de consorcio de moto',
      createdAt: new Date('2026-12-11T11:59:00.000Z'),
    },
    {
      id: 2,
      chatId: 10,
      runId: 19,
      role: Sender.assistant,
      text: 'Qual tipo de moto e quanto pode pagar por mes?',
      createdAt: new Date('2026-12-11T11:59:05.000Z'),
    },
    {
      id: 3,
      chatId: 10,
      runId: 20,
      role: Sender.user,
      text: 'Quero uma trail ate 600 reais',
      createdAt: new Date('2026-12-11T12:00:00.000Z'),
    },
  ];

  const mockMotos = [
    {
      nome: 'Cerrado Adv 300',
      categoria: 'trail',
      prazo: 72,
      valorParcela: 579.9,
    },
  ];

  beforeEach(async () => {
    mockTx = {} as Prisma.TransactionClient;
    prisma = {
      $transaction: vi.fn((cb: (tx: Prisma.TransactionClient) => unknown) =>
        cb(mockTx),
      ),
    };
    runsService = {
      markProcessing: vi.fn(),
      findById: vi.fn(),
      markCompleted: vi.fn(),
    };
    messagesService = {
      findByChatId: vi.fn(),
      create: vi.fn(),
    };
    motosService = {
      findAll: vi.fn(),
    };
    n8nClient = {
      generateReply: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GenerateAiReplyService,
        { provide: PrismaService, useValue: prisma },
        { provide: RunsService, useValue: runsService },
        { provide: MessagesService, useValue: messagesService },
        { provide: MotosService, useValue: motosService },
        { provide: N8nClient, useValue: n8nClient },
      ],
    }).compile();

    service = module.get<GenerateAiReplyService>(GenerateAiReplyService);
  });

  it('should claim a queued run, call n8n with mapped messages and motos, and atomically complete & persist the assistant reply', async () => {
    runsService.markProcessing.mockResolvedValue(true);
    runsService.findById.mockResolvedValue(mockProcessingRun);
    messagesService.findByChatId.mockResolvedValue(mockMessages);
    motosService.findAll.mockResolvedValue(mockMotos);
    n8nClient.generateReply.mockResolvedValue('Recomendo a Cerrado Adv 300.');
    runsService.markCompleted.mockResolvedValue(true);
    messagesService.create.mockResolvedValue({
      id: 4,
      chatId: 10,
      runId: 20,
      role: Sender.assistant,
      text: 'Recomendo a Cerrado Adv 300.',
      createdAt: new Date('2026-12-11T12:00:05.000Z'),
    });

    const outcome = await service.execute(20, { isRetry: false });

    expect(outcome).toBe('completed');
    expect(runsService.markProcessing).toHaveBeenCalledWith(20);
    expect(runsService.findById).toHaveBeenCalledWith(20);
    expect(messagesService.findByChatId).toHaveBeenCalledWith(10);
    expect(motosService.findAll).toHaveBeenCalledTimes(1);
    expect(n8nClient.generateReply).toHaveBeenCalledWith({
      messages: [
        { role: Sender.user, text: 'Oi, quero saber de consorcio de moto' },
        {
          role: Sender.assistant,
          text: 'Qual tipo de moto e quanto pode pagar por mes?',
        },
        { role: Sender.user, text: 'Quero uma trail ate 600 reais' },
      ],
      motos: mockMotos,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(runsService.markCompleted).toHaveBeenCalledWith(20, mockTx);
    expect(messagesService.create).toHaveBeenCalledWith(
      {
        chatId: 10,
        runId: 20,
        role: Sender.assistant,
        text: 'Recomendo a Cerrado Adv 300.',
      },
      mockTx,
    );
  });

  it('should skip immediately on first attempt when run is not in queued state (cancelled, completed, failed, processing, or missing)', async () => {
    runsService.markProcessing.mockResolvedValue(false);

    const outcome = await service.execute(20, { isRetry: false });

    expect(outcome).toBe('skipped');
    expect(runsService.findById).not.toHaveBeenCalled();
    expect(messagesService.findByChatId).not.toHaveBeenCalled();
    expect(motosService.findAll).not.toHaveBeenCalled();
    expect(n8nClient.generateReply).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should skip if run was cancelled right after markProcessing before loading context', async () => {
    runsService.markProcessing.mockResolvedValue(true);
    runsService.findById.mockResolvedValue({
      ...mockProcessingRun,
      state: RunStatus.cancelled,
    });

    const outcome = await service.execute(20, { isRetry: false });

    expect(outcome).toBe('skipped');
    expect(messagesService.findByChatId).not.toHaveBeenCalled();
    expect(motosService.findAll).not.toHaveBeenCalled();
    expect(n8nClient.generateReply).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should continue processing on retry when run is still in processing state', async () => {
    runsService.findById.mockResolvedValue(mockProcessingRun);
    messagesService.findByChatId.mockResolvedValue(mockMessages);
    motosService.findAll.mockResolvedValue(mockMotos);
    n8nClient.generateReply.mockResolvedValue('Resposta apos retry.');
    runsService.markCompleted.mockResolvedValue(true);
    messagesService.create.mockResolvedValue({});

    const outcome = await service.execute(20, { isRetry: true });

    expect(outcome).toBe('completed');
    expect(runsService.markProcessing).not.toHaveBeenCalled();
    expect(runsService.findById).toHaveBeenCalledWith(20);
    expect(n8nClient.generateReply).toHaveBeenCalledTimes(1);
    expect(messagesService.create).toHaveBeenCalledWith(
      {
        chatId: 10,
        runId: 20,
        role: Sender.assistant,
        text: 'Resposta apos retry.',
      },
      mockTx,
    );
  });

  it.each([
    RunStatus.cancelled,
    RunStatus.completed,
    RunStatus.failed,
    RunStatus.queued,
  ])('should skip on retry when run is in %s state', async (state) => {
    runsService.findById.mockResolvedValue({ ...mockProcessingRun, state });

    const outcome = await service.execute(20, { isRetry: true });

    expect(outcome).toBe('skipped');
    expect(runsService.markProcessing).not.toHaveBeenCalled();
    expect(messagesService.findByChatId).not.toHaveBeenCalled();
    expect(n8nClient.generateReply).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should skip on retry when run does not exist', async () => {
    runsService.findById.mockResolvedValue(null);

    const outcome = await service.execute(999, { isRetry: true });

    expect(outcome).toBe('skipped');
    expect(n8nClient.generateReply).not.toHaveBeenCalled();
  });

  it('should discard the AI reply and skip saving when run was cancelled mid-flight', async () => {
    runsService.markProcessing.mockResolvedValue(true);
    runsService.findById.mockResolvedValue(mockProcessingRun);
    messagesService.findByChatId.mockResolvedValue(mockMessages);
    motosService.findAll.mockResolvedValue(mockMotos);
    n8nClient.generateReply.mockResolvedValue('Resposta atrasada');
    runsService.markCompleted.mockResolvedValue(false);

    const outcome = await service.execute(20, { isRetry: false });

    expect(outcome).toBe('skipped');
    expect(runsService.markCompleted).toHaveBeenCalledWith(20, mockTx);
    expect(messagesService.create).not.toHaveBeenCalled();
  });

  it('should propagate errors from n8n without finalizing the run', async () => {
    runsService.markProcessing.mockResolvedValue(true);
    runsService.findById.mockResolvedValue(mockProcessingRun);
    messagesService.findByChatId.mockResolvedValue(mockMessages);
    motosService.findAll.mockResolvedValue(mockMotos);
    n8nClient.generateReply.mockRejectedValue(new Error('n8n timeout'));

    await expect(service.execute(20, { isRetry: false })).rejects.toThrow(
      'n8n timeout',
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(runsService.markCompleted).not.toHaveBeenCalled();
    expect(messagesService.create).not.toHaveBeenCalled();
  });
});
