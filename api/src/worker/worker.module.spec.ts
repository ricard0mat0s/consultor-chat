import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { ChatMessagesConsumer } from './chatMessages.consumer.js';
import { GenerateAiReplyService } from './generateAiReply.service.js';
import { MotosService } from './motos.service.js';
import { N8nClient } from './n8n.client.js';
import { WorkerModule } from './worker.module.js';

describe('WorkerModule', () => {
  it('should wire ChatMessagesConsumer, GenerateAiReplyService, MotosService, and N8nClient', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [WorkerModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        run: { findUnique: vi.fn(), updateMany: vi.fn() },
        message: { create: vi.fn(), findMany: vi.fn() },
        $transaction: vi.fn(),
      })
      .compile();

    expect(moduleRef.get(ChatMessagesConsumer)).toBeInstanceOf(
      ChatMessagesConsumer,
    );
    expect(moduleRef.get(GenerateAiReplyService)).toBeInstanceOf(
      GenerateAiReplyService,
    );
    expect(moduleRef.get(MotosService)).toBeInstanceOf(MotosService);
    expect(moduleRef.get(N8nClient)).toBeInstanceOf(N8nClient);

    await moduleRef.close();
  });
});
