import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type { ChatRecord } from './chat.types.js';
import { ChatsService } from './chats.service.js';

@Controller('chats')
export class ChatsController {
  constructor(private readonly chatsService: ChatsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@CurrentUser() user: AuthenticatedUser): Promise<ChatRecord> {
    return this.chatsService.create(user.id);
  }

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser): Promise<ChatRecord[]> {
    return this.chatsService.findAllByUser(user.id);
  }

  @Get(':chatId')
  findOne(
    @Param('chatId', ParseIntPipe) chatId: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ChatRecord> {
    return this.chatsService.findOwnedById(chatId, user.id);
  }
}
