import type { Sender } from '../generated/prisma/client.js';

export interface CatalogMoto {
  nome: string;
  categoria: string;
  prazo: number;
  valorParcela: number;
}

export interface ChatMessageJobInput {
  runId: number;
}

export interface N8nChatMessage {
  role: Sender;
  text: string;
}

export interface N8nRequest {
  messages: N8nChatMessage[];
  motos: CatalogMoto[];
}

export type GenerateAiReplyOutcome = 'completed' | 'skipped';
