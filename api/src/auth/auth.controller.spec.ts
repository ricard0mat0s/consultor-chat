import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import type {
  LoginDto,
  LoginResponse,
  RefreshTokenDto,
  RegisterDto,
  TokenResponse,
} from './dto/auth.dto.js';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: {
    register: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
  };

  const mockUser = {
    id: 1,
    username: 'Ricardo Silva',
    email: 'ricardo@example.com',
    createdAt: new Date('2026-12-07T18:00:00.000Z'),
  };

  const mockTokens: TokenResponse = {
    accessToken: 'jwt-access-token',
    refreshToken: 'opaque-refresh-token',
    expiresIn: 900,
  };

  const mockLoginResponse: LoginResponse = {
    ...mockTokens,
    user: mockUser,
  };

  beforeEach(async () => {
    authService = {
      register: vi.fn(),
      login: vi.fn(),
      refresh: vi.fn(),
      logout: vi.fn(),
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

  describe('register', () => {
    it('should delegate registration to AuthService', async () => {
      const dto: RegisterDto = {
        username: 'Ricardo Silva',
        email: 'ricardo@example.com',
        password: 'password123',
      };
      authService.register.mockResolvedValue(mockUser);

      const result = await controller.register(dto);

      expect(authService.register).toHaveBeenCalledWith(dto);
      expect(result).toEqual(mockUser);
    });

    it('should propagate ConflictException from AuthService', async () => {
      const dto: RegisterDto = {
        username: 'Ricardo Silva',
        email: 'ricardo@example.com',
        password: 'password123',
      };
      authService.register.mockRejectedValue(
        new ConflictException('A user with this email already exists'),
      );

      await expect(controller.register(dto)).rejects.toThrow(ConflictException);
    });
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

  describe('refresh', () => {
    it('should delegate token refresh to AuthService', async () => {
      const dto: RefreshTokenDto = { refreshToken: 'opaque-refresh-token' };
      authService.refresh.mockResolvedValue(mockTokens);

      const result = await controller.refresh(dto);

      expect(authService.refresh).toHaveBeenCalledWith('opaque-refresh-token');
      expect(result).toEqual(mockTokens);
    });
  });

  describe('logout', () => {
    it('should delegate logout to AuthService', async () => {
      const dto: RefreshTokenDto = { refreshToken: 'opaque-refresh-token' };
      authService.logout.mockResolvedValue(undefined);

      await controller.logout(dto);

      expect(authService.logout).toHaveBeenCalledWith('opaque-refresh-token');
    });
  });
});
