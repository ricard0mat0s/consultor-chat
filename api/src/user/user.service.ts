import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateUserInput,
  PublicUser,
  UserAuthRecord,
} from './user.types.js';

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

  async create(input: CreateUserInput): Promise<PublicUser> {
    const username = input.username.trim();
    const email = this.normalizeEmail(input.email);

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException('A user with this email already exists');
    }

    try {
      return await this.prisma.user.create({
        data: {
          username,
          email,
          password: input.passwordHash,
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

  async findById(id: string): Promise<PublicUser | null> {
    const numberId = Number(id);

    if (!Number.isInteger(numberId) || numberId <= 0) {
      return null;
    }

    return this.prisma.user.findUnique({
      where: { id: numberId },
      select: USER_PUBLIC_SELECT,
    });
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
