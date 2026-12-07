import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserService } from './user.service.js';

describe('UserService', () => {
  let service: UserService;
  let prisma: {
    user: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
  };

  const mockCreatedUser = {
    id: 1,
    username: 'Ricardo Silva',
    email: 'ricardo@example.com',
    createdAt: new Date('2026-12-07T18:00:00.000Z'),
  };

  const mockAuthRecord = {
    ...mockCreatedUser,
    password: 'salt:hashedpassword',
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    it('should register a new user with normalized email, trimmed username, and hashed password', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(mockCreatedUser);

      const result = await service.register({
        username: '  Ricardo Silva  ',
        email: '  Ricardo@Example.COM  ',
        password: 'super-secret-password',
      });

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'ricardo@example.com' },
        select: { id: true },
      });

      expect(prisma.user.create).toHaveBeenCalledTimes(1);
      const createArg = prisma.user.create.mock.calls[0][0];
      expect(createArg.data.username).toBe('Ricardo Silva');
      expect(createArg.data.email).toBe('ricardo@example.com');
      expect(createArg.data.password).not.toBe('super-secret-password');
      expect(createArg.data.password).toMatch(/^[a-f0-9]+:[a-f0-9]+$/);
      expect(createArg.select).toEqual({
        id: true,
        username: true,
        email: true,
        createdAt: true,
      });

      expect(result).toEqual(mockCreatedUser);
      expect(result).not.toHaveProperty('password');
    });

    it('should throw ConflictException when email is already registered', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1 });

      await expect(
        service.register({
          username: 'Ricardo',
          email: 'ricardo@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(ConflictException);

      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when Prisma reports unique constraint violation (P2002)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        service.register({
          username: 'Ricardo',
          email: 'ricardo@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException when username is blank', async () => {
      await expect(
        service.register({
          username: '   ',
          email: 'ricardo@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when email is invalid', async () => {
      await expect(
        service.register({
          username: 'Ricardo',
          email: 'not-an-email',
          password: 'password123',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when password is shorter than 6 characters', async () => {
      await expect(
        service.register({
          username: 'Ricardo',
          email: 'ricardo@example.com',
          password: '12345',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('findAuthRecordByEmail', () => {
    it('should retrieve user auth record by normalized email including password hash', async () => {
      prisma.user.findUnique.mockResolvedValue(mockAuthRecord);

      const result = await service.findAuthRecordByEmail(
        '  RICARDO@Example.com  ',
      );

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'ricardo@example.com' },
        select: {
          id: true,
          username: true,
          email: true,
          password: true,
          createdAt: true,
        },
      });
      expect(result).toEqual(mockAuthRecord);
    });

    it('should return null when user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const result = await service.findAuthRecordByEmail('missing@example.com');

      expect(result).toBeNull();
    });

    it('should return null without querying Prisma when email is blank', async () => {
      const result = await service.findAuthRecordByEmail('   ');

      expect(result).toBeNull();
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });
  });
});
