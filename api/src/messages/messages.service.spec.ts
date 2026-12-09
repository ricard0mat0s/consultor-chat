import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { Sender } from '../generated/prisma/client.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MessagesService } from './messages.service.js';

describe('MessagesService', () => {
  let service: MessagesService;
  let prisma: {
    message: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
  };

  const mockMessage = {
    id: 100,
    chatId: 10,
    runId: 20,
    role: Sender.user,
    text: 'Quero saber sobre consorcio de moto trail',
    createdAt: new Date('2026-12-09T15:00:00.000Z'),
  };

  beforeEach(async () => {
    prisma = {
      message: {
        create: vi.fn(),
        findMany: vi.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<MessagesService>(MessagesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a message using PrismaService when no tx is passed', async () => {
      prisma.message.create.mockResolvedValue(mockMessage);

      const result = await service.create({
        chatId: 10,
        runId: 20,
        role: Sender.user,
        text: mockMessage.text,
      });

      expect(prisma.message.create).toHaveBeenCalledWith({
        data: {
          chatId: 10,
          runId: 20,
          role: Sender.user,
          text: mockMessage.text,
        },
        select: {
          id: true,
          chatId: true,
          runId: true,
          role: true,
          text: true,
          createdAt: true,
        },
      });
      expect(result).toEqual(mockMessage);
    });

    it('should use the provided transaction client when tx is passed', async () => {
      const createSpy = vi.fn().mockResolvedValue(mockMessage);
      const tx = {
        message: { create: createSpy },
      } as unknown as Prisma.TransactionClient;

      const result = await service.create(
        {
          chatId: 10,
          runId: 20,
          role: Sender.user,
          text: mockMessage.text,
        },
        tx,
      );

      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(prisma.message.create).not.toHaveBeenCalled();
      expect(result).toEqual(mockMessage);
    });
  });

  describe('findByChatId', () => {
    it('should return messages for a chat ordered by createdAt asc then id asc', async () => {
      prisma.message.findMany.mockResolvedValue([mockMessage]);

      const result = await service.findByChatId(10);

      expect(prisma.message.findMany).toHaveBeenCalledWith({
        where: { chatId: 10 },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          chatId: true,
          runId: true,
          role: true,
          text: true,
          createdAt: true,
        },
      });
      expect(result).toEqual([mockMessage]);
    });

    it('should use the provided transaction client when tx is passed', async () => {
      const findManySpy = vi.fn().mockResolvedValue([mockMessage]);
      const tx = {
        message: { findMany: findManySpy },
      } as unknown as Prisma.TransactionClient;

      const result = await service.findByChatId(10, tx);

      expect(findManySpy).toHaveBeenCalledTimes(1);
      expect(prisma.message.findMany).not.toHaveBeenCalled();
      expect(result).toEqual([mockMessage]);
    });
  });
});
