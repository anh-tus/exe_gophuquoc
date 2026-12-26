import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { usableSecret } from './auth.service';
import { configure, requireEnv } from './platform';

async function bootstrap() {
  requireEnv(['IDENTITY_DATABASE_URL', 'IDENTITY_JWT_SECRET', 'FIREBASE_PROJECT_ID']);
  if (!usableSecret(process.env.IDENTITY_JWT_SECRET)) {
    console.error('Cannot start. IDENTITY_JWT_SECRET must be at least 32 bytes');
    process.exit(1);
  }
  const app = await NestFactory.create(AppModule);
  configure(app);
  const origins = [process.env.PUBLIC_WEB_ORIGIN || 'http://localhost:3000', process.env.OPERATIONS_PORTAL_ORIGIN || 'http://localhost:5174'];
  app.enableCors({ origin: origins, allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'], methods: ['GET', 'POST', 'PATCH', 'OPTIONS'] });
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 3101);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
