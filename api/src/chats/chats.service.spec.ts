import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { ChatsService } from './chats.service.js';

describe('ChatsService', () => {
  let service: ChatsService;
  let prisma: {
    chat: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
    };
  };

  const mockChat = {
    id: 10,
    userId: 1,
    createdAt: new Date('2026-12-08T20:00:00.000Z'),
  };

  beforeEach(async () => {
    prisma = {
      chat: {
        create: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<ChatsService>(ChatsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a chat for the authenticated user', async () => {
      prisma.chat.create.mockResolvedValue(mockChat);

      const result = await service.create(1);

      expect(prisma.chat.create).toHaveBeenCalledWith({
        data: { userId: 1 },
        select: { id: true, userId: true, createdAt: true },
      });
      expect(result).toEqual(mockChat);
    });
  });

  describe('findAllByUser', () => {
    it('should return chats owned by the user ordered by newest first', async () => {
      prisma.chat.findMany.mockResolvedValue([mockChat]);

      const result = await service.findAllByUser(1);

      expect(prisma.chat.findMany).toHaveBeenCalledWith({
        where: { userId: 1 },
        orderBy: { createdAt: 'desc' },
        select: { id: true, userId: true, createdAt: true },
      });
      expect(result).toEqual([mockChat]);
    });
  });

  describe('findOwnedById', () => {
    it('should return the chat when owned by the user', async () => {
      prisma.chat.findFirst.mockResolvedValue(mockChat);

      const result = await service.findOwnedById(10, 1);

      expect(prisma.chat.findFirst).toHaveBeenCalledWith({
        where: { id: 10, userId: 1 },
        select: { id: true, userId: true, createdAt: true },
      });
      expect(result).toEqual(mockChat);
    });

    it('should throw NotFoundException when chat does not exist or belongs to another user', async () => {
      prisma.chat.findFirst.mockResolvedValue(null);

      await expect(service.findOwnedById(10, 999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
