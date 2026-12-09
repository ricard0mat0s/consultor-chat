import type { RunStatus } from '../generated/prisma/client.js';

export interface RunRecord {
  id: number;
  chatId: number;
  state: RunStatus;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}
