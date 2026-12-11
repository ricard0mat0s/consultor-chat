import { getQueueToken } from '@nestjs/bullmq';
import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { RunStatus, Sender } from '../generated/prisma/client.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MessagesService } from '../messages/messages.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RunsService } from '../runs/runs.service.js';
import { ChatMessagesService } from './chatMessages.service.js';
import { ChatsService } from './chats.service.js';

describe('ChatMessagesService', () => {
  let service: ChatMessagesService;
  let mockTx: Prisma.TransactionClient;
  let prisma: {
    $transaction: ReturnType<typeof vi.fn>;
  };
  let chatsService: {
    findOwnedById: ReturnType<typeof vi.fn>;
  };
  let messagesService: {
    create: ReturnType<typeof vi.fn>;
    findByChatId: ReturnType<typeof vi.fn>;
  };
  let runsService: {
    cancelActiveByChatId: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    markFailed: ReturnType<typeof vi.fn>;
  };
  let chatQueue: {
    add: ReturnType<typeof vi.fn>;
  };

  const mockChat = {
    id: 10,
    userId: 1,
    createdAt: new Date('2026-12-09T15:00:00.000Z'),
  };

  const mockRun = {
    id: 20,
    chatId: 10,
    state: RunStatus.queued,
    errorMessage: null,
    createdAt: new Date('2026-12-09T15:01:00.000Z'),
    updatedAt: new Date('2026-12-09T15:01:00.000Z'),
  };

  const mockMessage = {
    id: 30,
    chatId: 10,
    runId: 20,
    role: Sender.user,
    text: 'Quero uma moto trail',
    createdAt: new Date('2026-12-09T15:01:00.000Z'),
  };

  beforeEach(async () => {
    mockTx = {} as Prisma.TransactionClient;
    prisma = {
      $transaction: vi.fn((cb: (tx: Prisma.TransactionClient) => unknown) =>
        cb(mockTx),
      ),
    };
    chatsService = {
      findOwnedById: vi.fn(),
    };
    messagesService = {
      create: vi.fn(),
      findByChatId: vi.fn(),
    };
    runsService = {
      cancelActiveByChatId: vi.fn(),
      create: vi.fn(),
      markFailed: vi.fn(),
    };
    chatQueue = {
      add: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatMessagesService,
        { provide: PrismaService, useValue: prisma },
        { provide: ChatsService, useValue: chatsService },
        { provide: MessagesService, useValue: messagesService },
        { provide: RunsService, useValue: runsService },
        { provide: getQueueToken('chat-run'), useValue: chatQueue },
      ],
    }).compile();

    service = module.get<ChatMessagesService>(ChatMessagesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendUserMessage', () => {
    it('should verify ownership, persist run & message in one transaction, and enqueue only after commit', async () => {
      const callOrder: string[] = [];

      chatsService.findOwnedById.mockImplementation(async () => {
        callOrder.push('findOwnedById');
        return mockChat;
      });
      prisma.$transaction.mockImplementation(
        async (cb: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
          callOrder.push('transaction:start');
          const result = await cb(mockTx);
          callOrder.push('transaction:commit');
          return result;
        },
      );
      runsService.cancelActiveByChatId.mockImplementation(async () => {
        callOrder.push('cancelActiveByChatId');
        return 1;
      });
      runsService.create.mockImplementation(async () => {
        callOrder.push('runs.create');
        return mockRun;
      });
      messagesService.create.mockImplementation(async () => {
        callOrder.push('messages.create');
        return mockMessage;
      });
      chatQueue.add.mockImplementation(async () => {
        callOrder.push('chatQueue.add');
        return { id: 'job-1' };
      });

      const result = await service.sendUserMessage(
        10,
        1,
        'Quero uma moto trail',
      );

      expect(chatsService.findOwnedById).toHaveBeenCalledWith(10, 1);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(runsService.cancelActiveByChatId).toHaveBeenCalledWith(10, mockTx);
      expect(runsService.create).toHaveBeenCalledWith(10, mockTx);
      expect(messagesService.create).toHaveBeenCalledWith(
        {
          chatId: 10,
          runId: 20,
          role: Sender.user,
          text: 'Quero uma moto trail',
        },
        mockTx,
      );
      expect(chatQueue.add).toHaveBeenCalledWith(
        'process-chat-message',
        { runId: 20 },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
        },
      );
      expect(callOrder).toEqual([
        'findOwnedById',
        'transaction:start',
        'cancelActiveByChatId',
        'runs.create',
        'messages.create',
        'transaction:commit',
        'chatQueue.add',
      ]);
      expect(result).toEqual({ message: mockMessage, run: mockRun });
    });

    it('should not enqueue a job when the transaction fails', async () => {
      chatsService.findOwnedById.mockResolvedValue(mockChat);
      prisma.$transaction.mockRejectedValue(new Error('DB write failed'));

      await expect(
        service.sendUserMessage(10, 1, 'Quero uma moto trail'),
      ).rejects.toThrow('DB write failed');

      expect(chatQueue.add).not.toHaveBeenCalled();
      expect(runsService.markFailed).not.toHaveBeenCalled();
    });

    it('should mark the run as failed and rethrow when enqueueing fails after commit', async () => {
      chatsService.findOwnedById.mockResolvedValue(mockChat);
      runsService.cancelActiveByChatId.mockResolvedValue(0);
      runsService.create.mockResolvedValue(mockRun);
      messagesService.create.mockResolvedValue(mockMessage);
      runsService.markFailed.mockResolvedValue(true);
      chatQueue.add.mockRejectedValue(new Error('Redis connection refused'));

      await expect(
        service.sendUserMessage(10, 1, 'Quero uma moto trail'),
      ).rejects.toThrow('Redis connection refused');

      expect(runsService.markFailed).toHaveBeenCalledWith(
        20,
        'Redis connection refused',
      );
    });

    it('should throw NotFoundException and skip transaction when chat is not owned', async () => {
      chatsService.findOwnedById.mockRejectedValue(
        new NotFoundException('Chat not found'),
      );

      await expect(service.sendUserMessage(99, 1, 'hello')).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(chatQueue.add).not.toHaveBeenCalled();
    });
  });

  describe('getMessages', () => {
    it('should verify ownership and return ordered messages for the chat', async () => {
      chatsService.findOwnedById.mockResolvedValue(mockChat);
      messagesService.findByChatId.mockResolvedValue([mockMessage]);

      const result = await service.getMessages(10, 1);

      expect(chatsService.findOwnedById).toHaveBeenCalledWith(10, 1);
      expect(messagesService.findByChatId).toHaveBeenCalledWith(10);
      expect(result).toEqual([mockMessage]);
    });

    it('should propagate NotFoundException when chat is not owned', async () => {
      chatsService.findOwnedById.mockRejectedValue(
        new NotFoundException('Chat not found'),
      );

      await expect(service.getMessages(99, 1)).rejects.toThrow(
        NotFoundException,
      );
      expect(messagesService.findByChatId).not.toHaveBeenCalled();
    });
  });
});
