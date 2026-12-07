import { Controller, Get, Param } from '@nestjs/common';

@Controller('user')
export class UserController {

  @Get(':id')
  getOne(@Param('id') id: string) : string {
    return `This path returns the user ${id}`
  }
  
}
