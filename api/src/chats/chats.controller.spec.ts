import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { RunStatus, Sender } from '../generated/prisma/client.js';
import { ChatMessagesService } from './chatMessages.service.js';
import { ChatsController } from './chats.controller.js';
import { ChatsService } from './chats.service.js';

describe('ChatsController', () => {
  let controller: ChatsController;
  let chatsService: {
    create: ReturnType<typeof vi.fn>;
    findAllByUser: ReturnType<typeof vi.fn>;
    findOwnedById: ReturnType<typeof vi.fn>;
  };
  let chatMessagesService: {
    sendUserMessage: ReturnType<typeof vi.fn>;
    getMessages: ReturnType<typeof vi.fn>;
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

  const mockRun = {
    id: 9,
    chatId: 10,
    state: RunStatus.queued,
    errorMessage: null,
    createdAt: new Date('2026-12-08T20:00:00.000Z'),
    updatedAt: new Date('2026-12-08T20:00:00.000Z'),
  };

  const mockMessage = {
    id: 5,
    chatId: 10,
    runId: 9,
    role: Sender.user,
    text: 'This is a sample message',
    createdAt: new Date('2026-12-08T20:00:00.000Z'),
  };

  beforeEach(async () => {
    chatsService = {
      create: vi.fn(),
      findAllByUser: vi.fn(),
      findOwnedById: vi.fn(),
    };

    chatMessagesService = {
      sendUserMessage: vi.fn(),
      getMessages: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChatsController],
      providers: [
        { provide: ChatsService, useValue: chatsService },
        { provide: ChatMessagesService, useValue: chatMessagesService },
      ],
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

  it('should send a user message to an owned chat', async () => {
    const sendResult = { message: mockMessage, run: mockRun };
    chatMessagesService.sendUserMessage.mockResolvedValue(sendResult);

    const result = await controller.sendMessage(
      10,
      { text: 'This is a sample message' },
      mockUser,
    );

    expect(chatMessagesService.sendUserMessage).toHaveBeenCalledWith(
      10,
      1,
      'This is a sample message',
    );
    expect(result).toEqual(sendResult);
  });

  it('should list messages for an owned chat', async () => {
    chatMessagesService.getMessages.mockResolvedValue([mockMessage]);

    const result = await controller.getMessages(10, mockUser);

    expect(chatMessagesService.getMessages).toHaveBeenCalledWith(10, 1);
    expect(result).toEqual([mockMessage]);
  });
});
