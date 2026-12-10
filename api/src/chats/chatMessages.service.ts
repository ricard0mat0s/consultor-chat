import { Injectable } from '@nestjs/common';
import { Sender } from '../generated/prisma/client.js';
import type { MessageRecord } from '../messages/message.types.js';
import { MessagesService } from '../messages/messages.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RunsService } from '../runs/runs.service.js';
import type { SendMessageResult } from './chat.types.js';
import { ChatsService } from './chats.service.js';

@Injectable()
export class ChatMessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatsService: ChatsService,
    private readonly messagesService: MessagesService,
    private readonly runsService: RunsService,
  ) {}

  async sendUserMessage(
    chatId: number,
    userId: number,
    text: string,
  ): Promise<SendMessageResult> {
    const chat = await this.chatsService.findOwnedById(chatId, userId);

    const { message, run } = await this.prisma.$transaction(async (tx) => {
      await this.runsService.cancelActiveByChatId(chat.id, tx);
      const createdRun = await this.runsService.create(chat.id, tx);
      const createdMessage = await this.messagesService.create(
        {
          chatId: chat.id,
          runId: createdRun.id,
          role: Sender.user,
          text,
        },
        tx,
      );

      return { message: createdMessage, run: createdRun };
    });

    return { message, run };
  }

  async getMessages(chatId: number, userId: number): Promise<MessageRecord[]> {
    const chat = await this.chatsService.findOwnedById(chatId, userId);
    return this.messagesService.findByChatId(chat.id);
  }
}
