import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('v1');
  const origins = [process.env.PUBLIC_WEB_ORIGIN || 'http://localhost:3000', process.env.OPERATIONS_PORTAL_ORIGIN || 'http://localhost:5174'];
  app.enableCors({ origin: origins, allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'], methods: ['GET', 'POST', 'PATCH', 'OPTIONS'] });
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 3101);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
