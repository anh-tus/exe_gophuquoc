import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { BookingService } from './booking.service';
import { NotificationService } from './notifications';
import { reportError } from './platform';

/** Runs expiry, escalation, completion, hold-release retries and email once a minute. */
@Injectable()
export class MaintenanceService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MaintenanceService.name);
  private timer?: NodeJS.Timeout;
  private readonly running = new Set<string>();

  constructor(private readonly bookings: BookingService, private readonly notifications: NotificationService) {}

  onModuleInit() {
    this.timer = setInterval(() => this.tick(), 60_000);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** Side by side: returning places can wait minutes for Supply, and email must not. */
  private tick() {
    void this.attempt('Maintenance', () => this.bookings.runMaintenance());
    void this.attempt('Email', () => this.notifications.deliver());
  }

  private async attempt(name: string, work: () => Promise<void>) {
    if (this.running.has(name)) return;
    this.running.add(name);
    try {
      await work();
    } catch (error) {
      this.logger.error(`${name} failed: ${error instanceof Error ? error.name : 'unknown error'}`);
      reportError(error, { job: name });
    } finally {
      this.running.delete(name);
    }
  }
}
