import { ConflictException } from '@nestjs/common';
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
    password: 'hashed-password-value',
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

  describe('create', () => {
    it('should create a user with normalized email, trimmed username, and stored passwordHash', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(mockCreatedUser);

      const result = await service.create({
        username: '  Ricardo Silva  ',
        email: '  Ricardo@Example.COM  ',
        passwordHash: 'hashed-password-value',
      });

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'ricardo@example.com' },
        select: { id: true },
      });

      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          username: 'Ricardo Silva',
          email: 'ricardo@example.com',
          password: 'hashed-password-value',
        },
        select: {
          id: true,
          username: true,
          email: true,
          createdAt: true,
        },
      });

      expect(result).toEqual(mockCreatedUser);
      expect(result).not.toHaveProperty('password');
    });

    it('should throw ConflictException when email is already registered', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1 });

      await expect(
        service.create({
          username: 'Ricardo',
          email: 'ricardo@example.com',
          passwordHash: 'hashed-password-value',
        }),
      ).rejects.toThrow(ConflictException);

      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when Prisma reports unique constraint violation (P2002)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        service.create({
          username: 'Ricardo',
          email: 'ricardo@example.com',
          passwordHash: 'hashed-password-value',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findById', () => {
    it('should return user when id is valid and found', async () => {
      prisma.user.findUnique.mockResolvedValue(mockCreatedUser);

      const result = await service.findById('1');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        select: {
          id: true,
          username: true,
          email: true,
          createdAt: true,
        },
      });
      expect(result).toEqual(mockCreatedUser);
    });

    it('should return null without querying Prisma when id is invalid', async () => {
      expect(await service.findById('abc')).toBeNull();
      expect(await service.findById('0')).toBeNull();
      expect(await service.findById('-5')).toBeNull();
      expect(await service.findById('1.5')).toBeNull();
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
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
