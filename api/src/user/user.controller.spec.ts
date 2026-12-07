import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import type { CreateUserDto, UserResponse } from './dto/user.dto.js';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';

describe('UserController', () => {
  let controller: UserController;
  let userService: {
    register: ReturnType<typeof vi.fn>;
  };

  const mockUser: UserResponse = {
    id: 1,
    username: 'Ricardo Silva',
    email: 'ricardo@example.com',
    createdAt: new Date('2026-12-07T18:00:00.000Z'),
  };

  beforeEach(async () => {
    userService = {
      register: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        {
          provide: UserService,
          useValue: userService,
        },
      ],
    }).compile();

    controller = module.get<UserController>(UserController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register', () => {
    it('should delegate user registration to UserService', async () => {
      const dto: CreateUserDto = {
        username: 'Ricardo Silva',
        email: 'ricardo@example.com',
        password: 'password123',
      };
      userService.register.mockResolvedValue(mockUser);

      const result = await controller.register(dto);

      expect(userService.register).toHaveBeenCalledWith(dto);
      expect(result).toEqual(mockUser);
    });

    it('should propagate ConflictException from UserService', async () => {
      const dto: CreateUserDto = {
        username: 'Ricardo Silva',
        email: 'ricardo@example.com',
        password: 'password123',
      };
      userService.register.mockRejectedValue(
        new ConflictException('A user with this email already exists'),
      );

      await expect(controller.register(dto)).rejects.toThrow(ConflictException);
    });
  });
});
