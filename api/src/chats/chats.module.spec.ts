import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ChatsController } from './chats.controller.js';
import { ChatsModule } from './chats.module.js';
import { ChatsService } from './chats.service.js';

describe('ChatsModule', () => {
  it('should import PrismaModule and export ChatsService', () => {
    const imports = Reflect.getMetadata('imports', ChatsModule) as unknown[];
    const exportsList = Reflect.getMetadata('exports', ChatsModule) as unknown[];

    expect(imports).toContain(PrismaModule);
    expect(exportsList).toContain(ChatsService);
  });

  it('should wire ChatsController and ChatsService', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ChatsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ chat: { create: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() } })
      .compile();

    expect(moduleRef.get(ChatsController)).toBeInstanceOf(ChatsController);
    expect(moduleRef.get(ChatsService)).toBeInstanceOf(ChatsService);

    await moduleRef.close();
  });
});
