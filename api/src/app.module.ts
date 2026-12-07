import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { UserController } from './user/user.controller.js';
import { RunsService } from './runs/runs.service.js';
import { RunsModule } from './runs/runs.module.js';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [PrismaModule, RunsModule, ConfigModule.forRoot({ isGlobal: true })],
  controllers: [AppController, UserController],
  providers: [AppService, RunsService],
})
export class AppModule {}
