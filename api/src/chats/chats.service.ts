import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ChatRecord } from './chat.types.js';

const CHAT_SELECT = {
  id: true,
  userId: true,
  createdAt: true,
} as const;

@Injectable()
export class ChatsService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: number): Promise<ChatRecord> {
    return this.prisma.chat.create({
      data: { userId },
      select: CHAT_SELECT,
    });
  }

  findAllByUser(userId: number): Promise<ChatRecord[]> {
    return this.prisma.chat.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: CHAT_SELECT,
    });
  }

  async findOwnedById(chatId: number, userId: number): Promise<ChatRecord> {
    const chat = await this.prisma.chat.findFirst({
      where: { id: chatId, userId },
      select: CHAT_SELECT,
    });

    if (!chat) {
      throw new NotFoundException('Chat not found');
    }

    return chat;
  }
}
