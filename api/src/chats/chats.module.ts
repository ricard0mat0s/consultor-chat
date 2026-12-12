import { Module } from '@nestjs/common';
import { MessagesModule } from '../messages/messages.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RunsModule } from '../runs/runs.module.js';
import { ChatMessagesService } from './chatMessages.service.js';
import { ChatsController } from './chats.controller.js';
import { ChatsService } from './chats.service.js';
import { BullModule } from '@nestjs/bullmq';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'chat-run',
    }),
    PrismaModule,
    MessagesModule,
    RunsModule
  ],
  controllers: [ChatsController],
  providers: [ChatsService, ChatMessagesService],
  exports: [ChatsService, ChatMessagesService],
})
export class ChatsModule {}
