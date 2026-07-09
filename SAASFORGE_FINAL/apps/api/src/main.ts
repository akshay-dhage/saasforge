// FIX #1: dotenv MUST be loaded before anything else — Sentry reads DSN from env
// at init time. The original code called Sentry.init() before dotenv.config(),
// so SENTRY_DSN was always undefined on startup.
import dotenv from 'dotenv';
import * as path from 'path';

const rootEnvPath = path.resolve(__dirname, '../../..', '.env');
dotenv.config({ path: rootEnvPath });

// Now Sentry can read the DSN correctly
import * as Sentry from '@sentry/node';
if (process.env.SENTRY_DSN) {
  Sentry.init({ dsn: process.env.SENTRY_DSN });
}

import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

function maskDatabaseUrl(url?: string): string {
  if (!url) return '';
  return url.replace(/^(.*?:\/\/)([^:]+):([^@]+)@/, '$1$2:***@');
}

async function bootstrap() {
  // FIX #2: Log env load result AFTER dotenv runs (not before)
  const logger = new Logger('Bootstrap');
  logger.log(`[env] loaded from: ${rootEnvPath}`);
  logger.log(`DATABASE_URL loaded: ${!!process.env.DATABASE_URL}`);
  if (process.env.DATABASE_URL) {
    logger.log(`DATABASE_URL (masked): ${maskDatabaseUrl(process.env.DATABASE_URL)}`);
  }

  // FIX #3: Validate required env vars at startup — fail loudly instead of
  // crashing deep inside a service with a cryptic error
  const required = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET'];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    logger.error(`Missing required env vars: ${missing.join(', ')}`);
    process.exit(1);
  }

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
  logger.log(`\n🚀 Nexus BaaS API running at http://localhost:${port}/v1`);
  logger.log(`📖 API Docs at http://localhost:${port}/api/docs\n`);
}

bootstrap();
