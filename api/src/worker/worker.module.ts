import { Module } from '@nestjs/common';
import { MessagesModule } from '../messages/messages.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RunsModule } from '../runs/runs.module.js';
import { ChatMessagesConsumer } from './chatMessages.consumer.js';
import { GenerateAiReplyService } from './generateAiReply.service.js';
import { MotosService } from './motos.service.js';
import { N8nClient } from './n8n.client.js';

@Module({
  imports: [PrismaModule, RunsModule, MessagesModule],
  providers: [
    MotosService,
    N8nClient,
    GenerateAiReplyService,
    ChatMessagesConsumer,
  ],
  exports: [MotosService, N8nClient, GenerateAiReplyService],
})
export class WorkerModule {}
