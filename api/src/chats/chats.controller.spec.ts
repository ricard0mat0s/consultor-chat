import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { ChatsController } from './chats.controller.js';
import { ChatsService } from './chats.service.js';

describe('ChatsController', () => {
  let controller: ChatsController;
  let chatsService: {
    create: ReturnType<typeof vi.fn>;
    findAllByUser: ReturnType<typeof vi.fn>;
    findOwnedById: ReturnType<typeof vi.fn>;
  };

  const mockUser: AuthenticatedUser = {
    id: 1,
    username: 'ricardo',
    email: 'ricardo@example.com',
  };

  const mockChat = {
    id: 10,
    userId: 1,
    createdAt: new Date('2026-12-08T20:00:00.000Z'),
  };

  beforeEach(async () => {
    chatsService = {
      create: vi.fn(),
      findAllByUser: vi.fn(),
      findOwnedById: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChatsController],
      providers: [{ provide: ChatsService, useValue: chatsService }],
    }).compile();

    controller = module.get<ChatsController>(ChatsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should create a chat using authenticated user id', async () => {
    chatsService.create.mockResolvedValue(mockChat);

    const result = await controller.create(mockUser);

    expect(chatsService.create).toHaveBeenCalledWith(1);
    expect(result).toEqual(mockChat);
  });

  it('should list all chats for the authenticated user', async () => {
    chatsService.findAllByUser.mockResolvedValue([mockChat]);

    const result = await controller.findAll(mockUser);

    expect(chatsService.findAllByUser).toHaveBeenCalledWith(1);
    expect(result).toEqual([mockChat]);
  });

  it('should return a single owned chat', async () => {
    chatsService.findOwnedById.mockResolvedValue(mockChat);

    const result = await controller.findOne(10, mockUser);

    expect(chatsService.findOwnedById).toHaveBeenCalledWith(10, 1);
    expect(result).toEqual(mockChat);
  });

  it('should propagate NotFoundException when chat is not owned', async () => {
    chatsService.findOwnedById.mockRejectedValue(
      new NotFoundException('Chat not found'),
    );

    await expect(controller.findOne(99, mockUser)).rejects.toThrow(
      NotFoundException,
    );
  });
});
