import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserController } from './user.controller.js';
import { UserModule } from './user.module.js';
import { UserService } from './user.service.js';

describe('UserModule', () => {
  it('should import PrismaModule and export UserService', () => {
    const imports = Reflect.getMetadata('imports', UserModule) as unknown[];
    const exportsList = Reflect.getMetadata('exports', UserModule) as unknown[];

    expect(imports).toContain(PrismaModule);
    expect(exportsList).toContain(UserService);
  });

  it('should wire UserController and UserService with PrismaService', async () => {
    const mockPrisma = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [UserModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    const controller = moduleRef.get(UserController);
    const service = moduleRef.get(UserService);

    expect(controller).toBeInstanceOf(UserController);
    expect(service).toBeInstanceOf(UserService);
  });
});
