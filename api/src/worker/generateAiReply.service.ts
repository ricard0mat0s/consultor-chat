import { Injectable } from '@nestjs/common';
import { RunStatus, Sender } from '../generated/prisma/client.js';
import { MessagesService } from '../messages/messages.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RunsService } from '../runs/runs.service.js';
import { MotosService } from './motos.service.js';
import { N8nClient } from './n8n.client.js';
import type { GenerateAiReplyOutcome } from './worker.types.js';

@Injectable()
export class GenerateAiReplyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly runsService: RunsService,
    private readonly messagesService: MessagesService,
    private readonly motosService: MotosService,
    private readonly n8nClient: N8nClient,
  ) {}

  async execute(
    runId: number,
    options: { isRetry?: boolean } = {},
  ): Promise<GenerateAiReplyOutcome> {
    const isRetry = options.isRetry ?? false;

    if (!isRetry) {
      const claimed = await this.runsService.markProcessing(runId);
      if (!claimed) {
        return 'skipped';
      }
    }

    const run = await this.runsService.findById(runId);
    if (!run || run.state !== RunStatus.processing) {
      return 'skipped';
    }

    const [messages, motos] = await Promise.all([
      this.messagesService.findByChatId(run.chatId),
      this.motosService.findAll(),
    ]);

    const replyText = await this.n8nClient.generateReply({
      messages: messages.map(({ role, text }) => ({ role, text })),
      motos,
    });

    return this.prisma.$transaction(async (tx) => {
      const completed = await this.runsService.markCompleted(run.id, tx);
      if (!completed) {
        return 'skipped';
      }

      await this.messagesService.create(
        {
          chatId: run.chatId,
          runId: run.id,
          role: Sender.assistant,
          text: replyText,
        },
        tx,
      );

      return 'completed';
    });
  }
}
