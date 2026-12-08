import { Injectable, UnauthorizedException } from '@nestjs/common';
import {
  PasswordHasher,
  RefreshTokenError,
  TokenService,
} from '@nestjs/authentication';
import { UserService } from '../user/user.service.js';
import type {
  LoginDto,
  LoginResponse,
  RegisterDto,
  RegisterResponse,
  TokenResponse,
} from './dto/auth.dto.js';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';
const INVALID_REFRESH_TOKEN_MESSAGE = 'Invalid or expired refresh token';

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async register(dto: RegisterDto): Promise<RegisterResponse> {
    const passwordHash = await this.passwordHasher.hash(dto.password);

    return this.userService.create({
      username: dto.username,
      email: dto.email,
      passwordHash,
    });
  }

  async login(dto: LoginDto): Promise<LoginResponse> {
    const userRecord = await this.userService.findAuthRecordByEmail(dto.email);
    const isPasswordValid = await this.passwordHasher.verify(
      dto.password,
      userRecord?.password,
    );

    if (!userRecord || !isPasswordValid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const tokens = await this.tokenService.issue(String(userRecord.id), {
      method: 'password',
    });

    const { password: _, ...user } = userRecord;

    return {
      ...tokens,
      user,
    };
  }

  async refresh(refreshToken: string): Promise<TokenResponse> {
    try {
      return await this.tokenService.refresh(refreshToken);
    } catch (error) {
      if (error instanceof RefreshTokenError) {
        throw new UnauthorizedException(INVALID_REFRESH_TOKEN_MESSAGE);
      }
      throw error;
    }
  }

  async logout(refreshToken: string): Promise<void> {
    await this.tokenService.revoke(refreshToken);
  }
}
