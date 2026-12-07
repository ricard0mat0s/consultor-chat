import type { UserResponse } from '../../user/dto/user.dto.js';

export interface LoginDto {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: UserResponse;
}
