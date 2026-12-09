import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RunsModule } from './runs.module.js';
import { RunsService } from './runs.service.js';

describe('RunsModule', () => {
  it('should import PrismaModule and export RunsService', () => {
    const imports = Reflect.getMetadata('imports', RunsModule) as unknown[];
    const exportsList = Reflect.getMetadata('exports', RunsModule) as unknown[];

    expect(imports).toContain(PrismaModule);
    expect(exportsList).toContain(RunsService);
  });

  it('should wire RunsController and RunsService', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [RunsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        run: {
          create: vi.fn(),
          findUnique: vi.fn(),
          findFirst: vi.fn(),
          updateMany: vi.fn(),
          update: vi.fn(),
        },
      })
      .compile();

    expect(moduleRef.get(RunsService)).toBeInstanceOf(RunsService);

    await moduleRef.close();
  });
});
