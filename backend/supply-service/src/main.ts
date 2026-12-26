import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { photoEnv } from './photos';
import { configure, requireEnv } from './platform';

async function bootstrap() {
  requireEnv(['SUPPLY_DATABASE_URL', 'IDENTITY_SERVICE_URL', 'SUPPLY_SERVICE_KEY', ...photoEnv()]);
  const app = await NestFactory.create(AppModule);
  configure(app);
  const origins = [process.env.PUBLIC_WEB_ORIGIN || 'http://localhost:3000', process.env.OPERATIONS_PORTAL_ORIGIN || 'http://localhost:5174'];
  app.enableCors({ origin: origins, allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'], methods: ['GET', 'POST', 'PATCH', 'OPTIONS'] });
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 3102);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
