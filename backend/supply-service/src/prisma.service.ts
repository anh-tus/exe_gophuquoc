import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '../generated/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  async onModuleDestroy(): Promise<void> {
    // Fails when the database is already gone, which must not keep the process alive.
    await this.$disconnect().catch(() => undefined);
  }
}
