import { UnauthorizedException } from '@nestjs/common';
import {
  PasswordHasher,
  RefreshTokenError,
  TokenService,
} from '@nestjs/authentication';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { UserService } from '../user/user.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let userService: {
    create: ReturnType<typeof vi.fn>;
    findAuthRecordByEmail: ReturnType<typeof vi.fn>;
  };
  let passwordHasher: {
    hash: ReturnType<typeof vi.fn>;
    verify: ReturnType<typeof vi.fn>;
  };
  let tokenService: {
    issue: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    revoke: ReturnType<typeof vi.fn>;
  };

  const createdAt = new Date('2026-12-07T18:00:00.000Z');
  const mockUser = {
    id: 1,
    username: 'Ricardo Silva',
    email: 'ricardo@example.com',
    createdAt,
  };
  const mockTokens = {
    accessToken: 'jwt-access-token',
    refreshToken: 'opaque-refresh-token',
    expiresIn: 900,
  };

  beforeEach(async () => {
    userService = {
      create: vi.fn(),
      findAuthRecordByEmail: vi.fn(),
    };
    passwordHasher = {
      hash: vi.fn(),
      verify: vi.fn(),
    };
    tokenService = {
      issue: vi.fn(),
      refresh: vi.fn(),
      revoke: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: userService },
        { provide: PasswordHasher, useValue: passwordHasher },
        { provide: TokenService, useValue: tokenService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    it('should hash password before calling UserService.create and return created user', async () => {
      passwordHasher.hash.mockResolvedValue('hashed-secret');
      userService.create.mockResolvedValue(mockUser);

      const result = await service.register({
        username: 'Ricardo Silva',
        email: 'ricardo@example.com',
        password: 'super-secret-password',
      });

      expect(passwordHasher.hash).toHaveBeenCalledWith('super-secret-password');
      expect(userService.create).toHaveBeenCalledWith({
        username: 'Ricardo Silva',
        email: 'ricardo@example.com',
        passwordHash: 'hashed-secret',
      });
      expect(result).toEqual(mockUser);
    });
  });

  describe('login', () => {
    it('should verify password, issue token pair, and return tokens + user without password', async () => {
      userService.findAuthRecordByEmail.mockResolvedValue({
        ...mockUser,
        password: 'stored-password-hash',
      });
      passwordHasher.verify.mockResolvedValue(true);
      tokenService.issue.mockResolvedValue(mockTokens);

      const result = await service.login({
        email: 'ricardo@example.com',
        password: 'super-secret-password',
      });

      expect(passwordHasher.verify).toHaveBeenCalledWith(
        'super-secret-password',
        'stored-password-hash',
      );
      expect(tokenService.issue).toHaveBeenCalledWith('1', {
        method: 'password',
      });
      expect(result).toEqual({
        ...mockTokens,
        user: mockUser,
      });
      expect(result.user).not.toHaveProperty('password');
    });

    it('should still call passwordHasher.verify and throw UnauthorizedException when user does not exist', async () => {
      userService.findAuthRecordByEmail.mockResolvedValue(null);
      passwordHasher.verify.mockResolvedValue(false);

      await expect(
        service.login({
          email: 'missing@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));

      expect(passwordHasher.verify).toHaveBeenCalledWith(
        'password123',
        undefined,
      );
      expect(tokenService.issue).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException when password is wrong', async () => {
      userService.findAuthRecordByEmail.mockResolvedValue({
        ...mockUser,
        password: 'stored-password-hash',
      });
      passwordHasher.verify.mockResolvedValue(false);

      await expect(
        service.login({
          email: 'ricardo@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));

      expect(tokenService.issue).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    it('should return a rotated token pair', async () => {
      tokenService.refresh.mockResolvedValue(mockTokens);

      const result = await service.refresh('old-refresh-token');

      expect(tokenService.refresh).toHaveBeenCalledWith('old-refresh-token');
      expect(result).toEqual(mockTokens);
    });

    it('should translate RefreshTokenError into UnauthorizedException', async () => {
      tokenService.refresh.mockRejectedValue(new RefreshTokenError('invalid'));

      await expect(service.refresh('bad-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('logout', () => {
    it('should revoke the refresh token', async () => {
      tokenService.revoke.mockResolvedValue(true);

      await service.logout('refresh-token');

      expect(tokenService.revoke).toHaveBeenCalledWith('refresh-token');
    });
  });
});
