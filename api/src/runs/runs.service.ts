import { Injectable } from '@nestjs/common';

@Injectable()
export class RunsService {
  
  updateStatus(runId: int, status: string): string {
    return "This run was updated"
  }

  findAll(): Runs[]{
    return "This is all availables runs"
  } 

}
