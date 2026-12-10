import {
  Body,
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
import type { MessageRecord } from '../messages/message.types.js';
import type { ChatRecord, SendMessageResult } from './chat.types.js';
import { ChatMessagesService } from './chatMessages.service.js';
import { ChatsService } from './chats.service.js';
import { CreateMessageDto } from './dto/create-message.dto.js';

@Controller('chats')
export class ChatsController {
  constructor(
    private readonly chatsService: ChatsService,
    private readonly chatMessagesService: ChatMessagesService,
  ) {}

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

  @Post(':chatId/messages')
  @HttpCode(HttpStatus.CREATED)
  sendMessage(
    @Param('chatId', ParseIntPipe) chatId: number,
    @Body() dto: CreateMessageDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SendMessageResult> {
    return this.chatMessagesService.sendUserMessage(chatId, user.id, dto.text);
  }

  @Get(':chatId/messages')
  getMessages(
    @Param('chatId', ParseIntPipe) chatId: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MessageRecord[]> {
    return this.chatMessagesService.getMessages(chatId, user.id);
  }
}
