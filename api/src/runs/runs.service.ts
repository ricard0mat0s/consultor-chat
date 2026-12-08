import { Injectable } from '@nestjs/common';

@Injectable()
export class RunsService {
  
  updateStatus(status: string): string {
    return "This run was updated"
  }

 }
