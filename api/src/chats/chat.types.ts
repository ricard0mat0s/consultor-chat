import type { MessageRecord } from '../messages/message.types.js';
import type { RunRecord } from '../runs/run.types.js';

export interface ChatRecord {
  id: number;
  userId: number;
  createdAt: Date;
}

export interface SendMessageResult {
  message: MessageRecord;
  run: RunRecord;
}
