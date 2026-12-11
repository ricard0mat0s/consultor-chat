import { Test, TestingModule } from '@nestjs/testing';
import { UnrecoverableError, type Job } from 'bullmq';
import { vi } from 'vitest';
import { RunsService } from '../runs/runs.service.js';
import { ChatMessagesConsumer } from './chatMessages.consumer.js';
import { GenerateAiReplyService } from './generateAiReply.service.js';
import type { ChatMessageJobInput } from './worker.types.js';

function createJob(
  overrides: Partial<Job<ChatMessageJobInput>> = {},
): Job<ChatMessageJobInput> {
  return {
    data: { runId: 20 },
    attemptsMade: 0,
    opts: { attempts: 3 },
    ...overrides,
  } as unknown as Job<ChatMessageJobInput>;
}

describe('ChatMessagesConsumer', () => {
  let consumer: ChatMessagesConsumer;
  let generateAiReplyService: {
    execute: ReturnType<typeof vi.fn>;
  };
  let runsService: {
    markFailed: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    generateAiReplyService = {
      execute: vi.fn(),
    };
    runsService = {
      markFailed: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatMessagesConsumer,
        { provide: GenerateAiReplyService, useValue: generateAiReplyService },
        { provide: RunsService, useValue: runsService },
      ],
    }).compile();

    consumer = module.get<ChatMessagesConsumer>(ChatMessagesConsumer);
  });

  describe('process', () => {
    it('should delegate first attempt to GenerateAiReplyService with isRetry=false', async () => {
      generateAiReplyService.execute.mockResolvedValue('completed');

      const outcome = await consumer.process(createJob({ attemptsMade: 0 }));

      expect(generateAiReplyService.execute).toHaveBeenCalledWith(20, {
        isRetry: false,
      });
      expect(outcome).toBe('completed');
    });

    it('should delegate retry attempt to GenerateAiReplyService with isRetry=true', async () => {
      generateAiReplyService.execute.mockResolvedValue('completed');

      const outcome = await consumer.process(createJob({ attemptsMade: 1 }));

      expect(generateAiReplyService.execute).toHaveBeenCalledWith(20, {
        isRetry: true,
      });
      expect(outcome).toBe('completed');
    });

    it('should throw UnrecoverableError when job input is missing a valid positive integer runId', async () => {
      await expect(
        consumer.process(
          createJob({ data: { runId: 'invalid' as unknown as number } }),
        ),
      ).rejects.toThrow(UnrecoverableError);

      await expect(
        consumer.process(createJob({ data: { runId: 0 } })),
      ).rejects.toThrow(UnrecoverableError);

      expect(generateAiReplyService.execute).not.toHaveBeenCalled();
    });

    it('should propagate errors from GenerateAiReplyService so BullMQ handles retries', async () => {
      generateAiReplyService.execute.mockRejectedValue(
        new Error('n8n timeout'),
      );

      await expect(consumer.process(createJob())).rejects.toThrow(
        'n8n timeout',
      );
      expect(runsService.markFailed).not.toHaveBeenCalled();
    });
  });

  describe('onFailed', () => {
    it('should NOT mark run as failed on intermediate retryable attempts', async () => {
      const job = createJob({ attemptsMade: 1, opts: { attempts: 3 } });

      await consumer.onFailed(job, new Error('n8n 503'));

      expect(runsService.markFailed).not.toHaveBeenCalled();
    });

    it('should mark run as failed when retry attempts are exhausted', async () => {
      runsService.markFailed.mockResolvedValue(true);
      const job = createJob({ attemptsMade: 3, opts: { attempts: 3 } });

      await consumer.onFailed(job, new Error('n8n 503'));

      expect(runsService.markFailed).toHaveBeenCalledWith(20, 'n8n 503');
    });

    it('should immediately mark run as failed on UnrecoverableError even before max attempts', async () => {
      runsService.markFailed.mockResolvedValue(true);
      const job = createJob({ attemptsMade: 1, opts: { attempts: 3 } });

      await consumer.onFailed(
        job,
        new UnrecoverableError('n8n webhook request failed with status 400'),
      );

      expect(runsService.markFailed).toHaveBeenCalledWith(
        20,
        'n8n webhook request failed with status 400',
      );
    });

    it('should mark run as failed when opts.attempts is omitted and first attempt fails', async () => {
      runsService.markFailed.mockResolvedValue(true);
      const job = createJob({ attemptsMade: 1, opts: {} });

      await consumer.onFailed(job, new Error('unexpected error'));

      expect(runsService.markFailed).toHaveBeenCalledWith(
        20,
        'unexpected error',
      );
    });

    it('should ignore undefined job or invalid runId', async () => {
      await consumer.onFailed(undefined, new Error('boom'));
      await consumer.onFailed(
        createJob({
          data: { runId: -1 },
          attemptsMade: 3,
          opts: { attempts: 3 },
        }),
        new Error('boom'),
      );

      expect(runsService.markFailed).not.toHaveBeenCalled();
    });
  });
});
