import type { Sender } from '../generated/prisma/client.js';

export interface MessageRecord {
  id: number;
  chatId: number;
  runId: number;
  role: Sender;
  text: string;
  createdAt: Date;
}

export interface CreateMessageInput {
  chatId: number;
  runId: number;
  role: Sender;
  text: string;
}
