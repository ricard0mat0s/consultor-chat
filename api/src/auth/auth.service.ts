import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { verifyPassword } from '../user/password.util.js';
import { UserService } from '../user/user.service.js';
import type { LoginDto, LoginResponse } from './dto/auth.dto.js';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';

@Injectable()
export class AuthService {
  constructor(private readonly userService: UserService) {}

  async login(dto: LoginDto): Promise<LoginResponse> {
    const email = dto.email?.trim() ?? '';
    const password = dto.password ?? '';

    if (!email) {
      throw new BadRequestException('Email is required');
    }

    if (!password) {
      throw new BadRequestException('Password is required');
    }

    const userRecord = await this.userService.findAuthRecordByEmail(dto.email);
    if (!userRecord) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const isPasswordValid = await verifyPassword(password, userRecord.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    return {
      user: {
        id: userRecord.id,
        username: userRecord.username,
        email: userRecord.email,
        createdAt: userRecord.createdAt,
      },
    };
  }
}
