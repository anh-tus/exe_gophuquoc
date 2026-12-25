import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { AdminBookingController, BookingController, PaymentController } from './booking.controller';
import { BookingService } from './booking.service';
import { MaintenanceService } from './maintenance.service';
import { PrismaService } from './prisma.service';

@Module({
  controllers: [HealthController, BookingController, AdminBookingController, PaymentController],
  providers: [PrismaService, BookingService, MaintenanceService],
})
export class AppModule {}
