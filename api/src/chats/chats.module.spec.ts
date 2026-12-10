import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { ChatMessagesService } from './chatMessages.service.js';
import { ChatsController } from './chats.controller.js';
import { ChatsModule } from './chats.module.js';
import { ChatsService } from './chats.service.js';

describe('ChatsModule', () => {
  it('should wire ChatsController, ChatsService, and ChatMessagesService', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ChatsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        chat: { create: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() },
        message: { create: vi.fn(), findMany: vi.fn() },
        run: { create: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
        $transaction: vi.fn(),
      })
      .compile();

    expect(moduleRef.get(ChatsController)).toBeInstanceOf(ChatsController);
    expect(moduleRef.get(ChatsService)).toBeInstanceOf(ChatsService);
    expect(moduleRef.get(ChatMessagesService)).toBeInstanceOf(
      ChatMessagesService,
    );

    await moduleRef.close();
  });
});
