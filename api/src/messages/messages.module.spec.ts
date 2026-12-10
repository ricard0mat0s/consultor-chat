import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { MessagesModule } from './messages.module.js';
import { MessagesService } from './messages.service.js';

describe('MessagesModule', () => {
  it('should wire MessagesService', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [MessagesModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ message: { create: vi.fn(), findMany: vi.fn() } })
      .compile();

    expect(moduleRef.get(MessagesService)).toBeInstanceOf(MessagesService);

    await moduleRef.close();
  });
});
