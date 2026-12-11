import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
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
    @InjectQueue('chat-run') private readonly chatQueue: Queue,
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

    try {
      await this.chatQueue.add(
        'process-chat-message',
        { runId: run.id },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
        },
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to enqueue chat run';
      await this.runsService.markFailed(run.id, errorMessage);
      throw error;
    }

    return { message, run };
  }

  async getMessages(chatId: number, userId: number): Promise<MessageRecord[]> {
    const chat = await this.chatsService.findOwnedById(chatId, userId);
    return this.messagesService.findByChatId(chat.id);
  }
}
