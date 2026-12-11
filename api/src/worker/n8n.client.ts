import { Injectable } from '@nestjs/common';
import { UnrecoverableError } from 'bullmq';
import type { N8nRequest } from './worker.types.js';

const DEFAULT_TIMEOUT_MS = 30_000;

function extractReplyText(responseBody: unknown): string | null {
  if (typeof responseBody === 'string') {
    const trimmedReply = responseBody.trim();
    return trimmedReply.length > 0 ? trimmedReply : null;
  }

  if (Array.isArray(responseBody)) {
    return responseBody.length > 0 ? extractReplyText(responseBody[0]) : null;
  }

  if (typeof responseBody === 'object' && responseBody !== null) {
    const responseFields = responseBody as Record<string, unknown>;
    const rawReply =
      responseFields.text ?? responseFields.reply ?? responseFields.output;
    if (typeof rawReply === 'string') {
      const trimmedReply = rawReply.trim();
      return trimmedReply.length > 0 ? trimmedReply : null;
    }
  }

  return null;
}

@Injectable()
export class N8nClient {
  async generateReply(requestBody: N8nRequest): Promise<string> {
    const webhookUrl = process.env.N8N_WEBHOOK_URL?.trim();
    if (!webhookUrl) {
      throw new UnrecoverableError('N8N_WEBHOOK_URL is not configured');
    }

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });

    if (!response.ok) {
      const isRetryable =
        response.status >= 500 ||
        response.status === 408 ||
        response.status === 429;
      const errorMessage = `n8n webhook request failed with status ${response.status}`;

      if (isRetryable) {
        throw new Error(errorMessage);
      }

      throw new UnrecoverableError(errorMessage);
    }

    let responseBody: unknown;
    try {
      responseBody = await response.json();
    } catch {
      throw new UnrecoverableError('n8n webhook returned invalid JSON');
    }

    const replyText = extractReplyText(responseBody);
    if (!replyText) {
      throw new UnrecoverableError(
        'n8n webhook response did not include a non-empty reply text',
      );
    }

    return replyText;
  }
}
