import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import type { LoginDto, LoginResponse } from './dto/auth.dto.js';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: {
    login: ReturnType<typeof vi.fn>;
  };

  const mockLoginResponse: LoginResponse = {
    user: {
      id: 1,
      username: 'Ricardo Silva',
      email: 'ricardo@example.com',
      createdAt: new Date('2026-12-07T18:00:00.000Z'),
    },
  };

  beforeEach(async () => {
    authService = {
      login: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('login', () => {
    it('should delegate login to AuthService', async () => {
      const dto: LoginDto = {
        email: 'ricardo@example.com',
        password: 'password123',
      };
      authService.login.mockResolvedValue(mockLoginResponse);

      const result = await controller.login(dto);

      expect(authService.login).toHaveBeenCalledWith(dto);
      expect(result).toEqual(mockLoginResponse);
    });

    it('should propagate UnauthorizedException from AuthService', async () => {
      const dto: LoginDto = {
        email: 'ricardo@example.com',
        password: 'wrong-password',
      };
      authService.login.mockRejectedValue(
        new UnauthorizedException('Invalid email or password'),
      );

      await expect(controller.login(dto)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
