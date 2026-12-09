import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateMessageInput, MessageRecord } from './message.types.js';

const MESSAGE_SELECT = {
  id: true,
  chatId: true,
  runId: true,
  role: true,
  text: true,
  createdAt: true,
} as const;

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  create(
    input: CreateMessageInput,
    tx?: Prisma.TransactionClient,
  ): Promise<MessageRecord> {
    const db = tx ?? this.prisma;
    return db.message.create({
      data: {
        chatId: input.chatId,
        runId: input.runId,
        role: input.role,
        text: input.text,
      },
      select: MESSAGE_SELECT,
    });
  }

  findByChatId(
    chatId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<MessageRecord[]> {
    const db = tx ?? this.prisma;
    return db.message.findMany({
      where: { chatId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: MESSAGE_SELECT,
    });
  }
}
