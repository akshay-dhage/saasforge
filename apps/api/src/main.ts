import * as Sentry from '@sentry/node';
Sentry.init({ dsn: process.env.SENTRY_DSN });

import dotenv from 'dotenv';
dotenv.config({ path: ['.env.local', '.env'] });

import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'error', 'warn', 'debug'],
  });

  // ── Security ──────────────────────────────────────────────────────────────
  app.use(helmet());

  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Project-ID'],
  });

  // ── Validation ────────────────────────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // ── Global prefix ─────────────────────────────────────────────────────────
  app.setGlobalPrefix('v1');

  // ── Swagger API Docs ──────────────────────────────────────────────────────
  const config = new DocumentBuilder()
    .setTitle('Nexus BaaS API')
    .setDescription(
      'The complete Nexus Backend-as-a-Service API. Auth, Database, Storage, Email, and more.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'JWT',
    )
    .addApiKey({ type: 'apiKey', name: 'X-API-Key', in: 'header' }, 'ApiKey')
    .addTag('Auth', 'User registration, login, and session management')
    .addTag('Projects', 'Project creation and management')
    .addTag('Database', 'Dynamic table creation and auto-REST API')
    .addTag('Storage', 'File upload, download, and signed URLs')
    .addTag('API Keys', 'API key generation and management')
    .addTag('Team', 'Project member invites and role management')
    .addTag('Email', 'Transactional email and email logs')
    .addTag('Billing', 'Subscription and payment management')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  // ── Start ─────────────────────────────────────────────────────────────────
  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`\n🚀 Nexus BaaS API running at http://localhost:${port}/v1`);
  console.log(`📖 API Docs at http://localhost:${port}/api/docs\n`);
}

bootstrap();
