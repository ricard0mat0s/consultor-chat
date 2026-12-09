import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RunsService } from './runs.service.js';

@Module({
  imports: [PrismaModule],
  providers: [RunsService],
  exports: [RunsService],
})
export class RunsModule {}
