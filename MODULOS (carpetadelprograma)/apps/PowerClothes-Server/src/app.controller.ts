import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  getHealth(): Record<string, unknown> {
    return {
      status: 'ok',
      service: 'PowerClothes-Server',
      timestamp: new Date().toISOString(),
    };
  }
}
