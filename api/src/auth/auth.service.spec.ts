import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { hashPassword } from '../user/password.util.js';
import { UserService } from '../user/user.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let userService: {
    findAuthRecordByEmail: ReturnType<typeof vi.fn>;
  };

  const createdAt = new Date('2026-12-07T18:00:00.000Z');

  beforeEach(async () => {
    userService = {
      findAuthRecordByEmail: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UserService,
          useValue: userService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('should return { user } without password when credentials are valid', async () => {
      const storedHash = await hashPassword('super-secret-password');
      userService.findAuthRecordByEmail.mockResolvedValue({
        id: 1,
        username: 'Ricardo Silva',
        email: 'ricardo@example.com',
        password: storedHash,
        createdAt,
      });

      const result = await service.login({
        email: '  Ricardo@Example.COM  ',
        password: 'super-secret-password',
      });

      expect(userService.findAuthRecordByEmail).toHaveBeenCalledWith(
        '  Ricardo@Example.COM  ',
      );
      expect(result).toEqual({
        user: {
          id: 1,
          username: 'Ricardo Silva',
          email: 'ricardo@example.com',
          createdAt,
        },
      });
      expect(result.user).not.toHaveProperty('password');
    });

    it('should throw UnauthorizedException with generic message when user does not exist', async () => {
      userService.findAuthRecordByEmail.mockResolvedValue(null);

      await expect(
        service.login({
          email: 'missing@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
    });

    it('should throw UnauthorizedException with generic message when password is wrong', async () => {
      const storedHash = await hashPassword('correct-password');
      userService.findAuthRecordByEmail.mockResolvedValue({
        id: 1,
        username: 'Ricardo Silva',
        email: 'ricardo@example.com',
        password: storedHash,
        createdAt,
      });

      await expect(
        service.login({
          email: 'ricardo@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
    });

    it('should throw BadRequestException when email is blank', async () => {
      await expect(
        service.login({
          email: '   ',
          password: 'password123',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(userService.findAuthRecordByEmail).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when password is empty', async () => {
      await expect(
        service.login({
          email: 'ricardo@example.com',
          password: '',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(userService.findAuthRecordByEmail).not.toHaveBeenCalled();
    });
  });
});
