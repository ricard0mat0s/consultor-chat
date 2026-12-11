import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { RunStatus } from '../generated/prisma/client.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RunsService } from './runs.service.js';

describe('RunsService', () => {
  let service: RunsService;
  let prisma: {
    run: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
  };

  const mockRun = {
    id: 20,
    chatId: 10,
    state: RunStatus.queued,
    errorMessage: null,
    createdAt: new Date('2026-12-09T15:00:00.000Z'),
    updatedAt: new Date('2026-12-09T15:00:00.000Z'),
  };

  const expectedSelect = {
    id: true,
    chatId: true,
    state: true,
    errorMessage: true,
    createdAt: true,
    updatedAt: true,
  };

  beforeEach(async () => {
    prisma = {
      run: {
        create: vi.fn(),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        updateMany: vi.fn(),
        update: vi.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [RunsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<RunsService>(RunsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a queued run for the chat', async () => {
      prisma.run.create.mockResolvedValue(mockRun);

      const result = await service.create(10);

      expect(prisma.run.create).toHaveBeenCalledWith({
        data: { chatId: 10 },
        select: expectedSelect,
      });
      expect(result).toEqual(mockRun);
    });

    it('should use the provided transaction client when tx is passed', async () => {
      const createSpy = vi.fn().mockResolvedValue(mockRun);
      const tx = {
        run: { create: createSpy },
      } as unknown as Prisma.TransactionClient;

      const result = await service.create(10, tx);

      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(prisma.run.create).not.toHaveBeenCalled();
      expect(result).toEqual(mockRun);
    });
  });

  describe('findById', () => {
    it('should find a run by id', async () => {
      prisma.run.findUnique.mockResolvedValue(mockRun);

      const result = await service.findById(20);

      expect(prisma.run.findUnique).toHaveBeenCalledWith({
        where: { id: 20 },
        select: expectedSelect,
      });
      expect(result).toEqual(mockRun);
    });
  });

  describe('findLatestByChatId', () => {
    it('should find the latest run for a chat ordered by newest first', async () => {
      prisma.run.findFirst.mockResolvedValue(mockRun);

      const result = await service.findLatestByChatId(10);

      expect(prisma.run.findFirst).toHaveBeenCalledWith({
        where: { chatId: 10 },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: expectedSelect,
      });
      expect(result).toEqual(mockRun);
    });
  });

  describe('cancelActiveByChatId', () => {
    it('should cancel queued and processing runs for the chat', async () => {
      prisma.run.updateMany.mockResolvedValue({ count: 1 });

      const count = await service.cancelActiveByChatId(10);

      expect(prisma.run.updateMany).toHaveBeenCalledWith({
        where: {
          chatId: 10,
          state: { in: [RunStatus.queued, RunStatus.processing] },
        },
        data: { state: RunStatus.cancelled },
      });
      expect(count).toBe(1);
    });

    it('should use the provided transaction client when tx is passed', async () => {
      const updateManySpy = vi.fn().mockResolvedValue({ count: 2 });
      const tx = {
        run: { updateMany: updateManySpy },
      } as unknown as Prisma.TransactionClient;

      const count = await service.cancelActiveByChatId(10, tx);

      expect(updateManySpy).toHaveBeenCalledTimes(1);
      expect(prisma.run.updateMany).not.toHaveBeenCalled();
      expect(count).toBe(2);
    });
  });

  describe('markProcessing', () => {
    it('should return true when transitioning from queued to processing', async () => {
      prisma.run.updateMany.mockResolvedValue({ count: 1 });

      const transitioned = await service.markProcessing(20);

      expect(prisma.run.updateMany).toHaveBeenCalledWith({
        where: { id: 20, state: RunStatus.queued },
        data: { state: RunStatus.processing },
      });
      expect(transitioned).toBe(true);
    });

    it('should return false when run is no longer queued', async () => {
      prisma.run.updateMany.mockResolvedValue({ count: 0 });

      const transitioned = await service.markProcessing(20);

      expect(transitioned).toBe(false);
    });
  });

  describe('markCompleted', () => {
    it('should return true when transitioning from processing to completed', async () => {
      prisma.run.updateMany.mockResolvedValue({ count: 1 });

      const transitioned = await service.markCompleted(20);

      expect(prisma.run.updateMany).toHaveBeenCalledWith({
        where: { id: 20, state: RunStatus.processing },
        data: { state: RunStatus.completed },
      });
      expect(transitioned).toBe(true);
    });

    it('should return false when run was cancelled or not processing', async () => {
      prisma.run.updateMany.mockResolvedValue({ count: 0 });

      const transitioned = await service.markCompleted(20);

      expect(transitioned).toBe(false);
    });
  });

  describe('markFailed', () => {
    it('should return true when transitioning a queued or processing run to failed', async () => {
      prisma.run.updateMany.mockResolvedValue({ count: 1 });

      const transitioned = await service.markFailed(20, 'Redis unreachable');

      expect(prisma.run.updateMany).toHaveBeenCalledWith({
        where: {
          id: 20,
          state: { in: [RunStatus.queued, RunStatus.processing] },
        },
        data: {
          state: RunStatus.failed,
          errorMessage: 'Redis unreachable',
        },
      });
      expect(transitioned).toBe(true);
    });

    it('should return false when run is already cancelled, completed, or failed', async () => {
      prisma.run.updateMany.mockResolvedValue({ count: 0 });

      const transitioned = await service.markFailed(20, 'Timeout');

      expect(transitioned).toBe(false);
    });

    it('should use the provided transaction client when tx is passed', async () => {
      const updateManySpy = vi.fn().mockResolvedValue({ count: 1 });
      const tx = {
        run: { updateMany: updateManySpy },
      } as unknown as Prisma.TransactionClient;

      const transitioned = await service.markFailed(20, 'Timeout', tx);

      expect(updateManySpy).toHaveBeenCalledTimes(1);
      expect(prisma.run.updateMany).not.toHaveBeenCalled();
      expect(transitioned).toBe(true);
    });
  });
});
