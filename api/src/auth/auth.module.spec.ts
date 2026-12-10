import 'reflect-metadata';
import { AuthenticationModule } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthController } from './auth.controller.js';
import { AuthModule } from './auth.module.js';
import { AuthService } from './auth.service.js';
import { JwtAuthProvider } from './jwt-auth.provider.js';

describe('AuthModule', () => {
  it('should wire AuthController, AuthService, and JwtAuthProvider', async () => {
    const mockPrisma = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        AuthenticationModule.forRoot({
          accessToken: {
            key: 'test-secret-key-at-least-32-bytes-long!!',
            issuer: 'dev-integration-api',
            audience: 'api',
            ttl: '15m',
          },
        }),
        AuthModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    const controller = moduleRef.get(AuthController);
    const service = moduleRef.get(AuthService);
    const jwtProvider = moduleRef.get(JwtAuthProvider);

    expect(controller).toBeInstanceOf(AuthController);
    expect(service).toBeInstanceOf(AuthService);
    expect(jwtProvider).toBeInstanceOf(JwtAuthProvider);

    await moduleRef.close();
  });
});
