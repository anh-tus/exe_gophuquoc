import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { mailEnv } from './notifications';
import { configure, requireEnv } from './platform';

async function bootstrap() {
  requireEnv(['BOOKING_DATABASE_URL', 'IDENTITY_SERVICE_URL', 'SUPPLY_SERVICE_URL', 'INTERNAL_SERVICE_KEY', ...mailEnv()]);
  const app = await NestFactory.create(AppModule);
  configure(app);
  const origins = [process.env.PUBLIC_WEB_ORIGIN || 'http://localhost:3000', process.env.OPERATIONS_PORTAL_ORIGIN || 'http://localhost:5174'];
  app.enableCors({ origin: origins, allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'], methods: ['GET', 'POST', 'OPTIONS'] });
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 3103);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
