import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { UnrecoverableError, type Job } from 'bullmq';
import { RunsService } from '../runs/runs.service.js';
import { GenerateAiReplyService } from './generateAiReply.service.js';
import type {
  ChatMessageJobInput,
  GenerateAiReplyOutcome,
} from './worker.types.js';

function isValidRunId(runIdCandidate: unknown): runIdCandidate is number {
  return (
    typeof runIdCandidate === 'number' &&
    Number.isInteger(runIdCandidate) &&
    runIdCandidate > 0
  );
}

@Processor('chat-run', { lockDuration: 60_000 })
export class ChatMessagesConsumer extends WorkerHost {
  constructor(
    private readonly generateAiReplyService: GenerateAiReplyService,
    private readonly runsService: RunsService,
  ) {
    super();
  }

  async process(
    job: Job<ChatMessageJobInput>,
  ): Promise<GenerateAiReplyOutcome> {
    const runId = job.data?.runId;
    if (!isValidRunId(runId)) {
      throw new UnrecoverableError(
        'Invalid job input: missing positive integer runId',
      );
    }

    return this.generateAiReplyService.execute(runId, {
      isRetry: job.attemptsMade > 0,
    });
  }

  @OnWorkerEvent('failed')
  async onFailed(
    job: Job<ChatMessageJobInput> | undefined,
    error: Error,
  ): Promise<void> {
    const runId = job?.data?.runId;
    if (!job || !isValidRunId(runId)) {
      return;
    }

    const maxAttempts = job.opts.attempts ?? 1;
    const isFinalFailure =
      job.attemptsMade >= maxAttempts || error instanceof UnrecoverableError;

    if (!isFinalFailure) {
      return;
    }

    await this.runsService.markFailed(runId, error.message);
  }
}
