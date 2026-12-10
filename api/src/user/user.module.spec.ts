import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserController } from './user.controller.js';
import { UserModule } from './user.module.js';
import { UserService } from './user.service.js';

describe('UserModule', () => {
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

    await moduleRef.close();
  });
});
