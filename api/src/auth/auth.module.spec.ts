import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserModule } from '../user/user.module.js';
import { AuthController } from './auth.controller.js';
import { AuthModule } from './auth.module.js';
import { AuthService } from './auth.service.js';

describe('AuthModule', () => {
  it('should import UserModule and export AuthService', () => {
    const imports = Reflect.getMetadata('imports', AuthModule) as unknown[];
    const exportsList = Reflect.getMetadata('exports', AuthModule) as unknown[];

    expect(imports).toContain(UserModule);
    expect(exportsList).toContain(AuthService);
  });

  it('should wire AuthController and AuthService with UserModule', async () => {
    const mockPrisma = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AuthModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    const controller = moduleRef.get(AuthController);
    const service = moduleRef.get(AuthService);

    expect(controller).toBeInstanceOf(AuthController);
    expect(service).toBeInstanceOf(AuthService);
  });
});
