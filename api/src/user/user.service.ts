import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateUserDto,
  UserAuthRecord,
  UserResponse,
} from './dto/user.dto.js';
import { hashPassword } from './password.util.js';

const USER_PUBLIC_SELECT = {
  id: true,
  username: true,
  email: true,
  createdAt: true,
} as const;

const USER_AUTH_SELECT = {
  ...USER_PUBLIC_SELECT,
  password: true,
} as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

function isPrismaUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async register(dto: CreateUserDto): Promise<UserResponse> {
    const username = dto.username?.trim() ?? '';
    const email = this.normalizeEmail(dto.email);
    const password = dto.password ?? '';

    if (!username) {
      throw new BadRequestException('Username is required');
    }

    if (!EMAIL_PATTERN.test(email)) {
      throw new BadRequestException('Valid email is required');
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new BadRequestException(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`,
      );
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException('A user with this email already exists');
    }

    const hashedPassword = await hashPassword(password);

    try {
      return await this.prisma.user.create({
        data: {
          username,
          email,
          password: hashedPassword,
        },
        select: USER_PUBLIC_SELECT,
      });
    } catch (error) {
      if (isPrismaUniqueConstraintError(error)) {
        throw new ConflictException('A user with this email already exists');
      }
      throw error;
    }
  }

  async findAuthRecordByEmail(email: string): Promise<UserAuthRecord | null> {
    const normalizedEmail = this.normalizeEmail(email);

    if (!normalizedEmail) {
      return null;
    }

    return this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: USER_AUTH_SELECT,
    });
  }

  private normalizeEmail(email: string | undefined): string {
    return email?.trim().toLowerCase() ?? '';
  }
}
