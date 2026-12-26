import { Controller, Get } from '@nestjs/common';
import { checkDatabase } from './platform';
import { PrismaService } from './prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  async getHealth() {
    await checkDatabase(this.db);
    return { status: 'ok', service: 'identity-service' };
  }
}
