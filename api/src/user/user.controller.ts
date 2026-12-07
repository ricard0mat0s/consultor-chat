import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import type { CreateUserDto, UserResponse } from './dto/user.dto.js';
import { UserService } from './user.service.js';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  register(@Body() dto: CreateUserDto): Promise<UserResponse> {
    return this.userService.register(dto);
  }
}
