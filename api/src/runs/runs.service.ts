import { Injectable } from '@nestjs/common';
import { RunStatus } from '../generated/prisma/client.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RunRecord } from './run.types.js';

const RUN_SELECT = {
  id: true,
  chatId: true,
  state: true,
  errorMessage: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class RunsService {
  constructor(private readonly prisma: PrismaService) {}

  create(chatId: number, tx?: Prisma.TransactionClient): Promise<RunRecord> {
    const db = tx ?? this.prisma;
    return db.run.create({
      data: { chatId },
      select: RUN_SELECT,
    });
  }

  findById(
    runId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<RunRecord | null> {
    const db = tx ?? this.prisma;
    return db.run.findUnique({
      where: { id: runId },
      select: RUN_SELECT,
    });
  }

  findLatestByChatId(
    chatId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<RunRecord | null> {
    const db = tx ?? this.prisma;
    return db.run.findFirst({
      where: { chatId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: RUN_SELECT,
    });
  }

  async cancelActiveByChatId(
    chatId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<number> {
    const db = tx ?? this.prisma;
    const result = await db.run.updateMany({
      where: {
        chatId,
        state: { in: [RunStatus.queued, RunStatus.processing] },
      },
      data: { state: RunStatus.cancelled },
    });
    return result.count;
  }

  async markProcessing(
    runId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const db = tx ?? this.prisma;
    const result = await db.run.updateMany({
      where: { id: runId, state: RunStatus.queued },
      data: { state: RunStatus.processing },
    });
    return result.count > 0;
  }

  async markCompleted(
    runId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const db = tx ?? this.prisma;
    const result = await db.run.updateMany({
      where: { id: runId, state: RunStatus.processing },
      data: { state: RunStatus.completed },
    });
    return result.count > 0;
  }

  async markFailed(
    runId: number,
    errorMessage: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const db = tx ?? this.prisma;
    const result = await db.run.updateMany({
      where: {
        id: runId,
        state: { in: [RunStatus.queued, RunStatus.processing] },
      },
      data: {
        state: RunStatus.failed,
        errorMessage,
      },
    });
    return result.count > 0;
  }
}
