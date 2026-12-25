import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { BookingService } from './booking.service';

/** Runs expiry, escalation, completion and hold-release retries once a minute. */
@Injectable()
export class MaintenanceService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MaintenanceService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly bookings: BookingService) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), 60_000);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.bookings.runMaintenance();
    } catch (error) {
      this.logger.error(`Maintenance failed: ${error instanceof Error ? error.name : 'unknown error'}`);
    } finally {
      this.running = false;
    }
  }
}
