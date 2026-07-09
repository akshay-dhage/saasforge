import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import path from 'path';
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { ProjectsModule } from './projects/projects.module';
import { DatabaseModule } from './database/database.module';
import { StorageModule } from './storage/storage.module';
import { EmailModule } from './email/email.module';
import { BillingModule } from './billing/billing.module';
import { UsageModule } from './usage/usage.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { TeamModule } from './team/team.module';
import { SmsModule } from './sms/sms.module';
import { PushModule } from './push/push.module';
import { NosqlModule } from './nosql/nosql.module';
import { FunctionsModule } from './functions/functions.module';
import { DomainsModule } from './domains/domains.module';
import { TemplatesModule } from './templates/templates.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: path.resolve(process.cwd(), '.env'),
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    CommonModule,
    AuthModule,
    ProjectsModule,
    DatabaseModule,
    StorageModule,
    EmailModule,
    BillingModule,
    UsageModule,
    ApiKeysModule,
    TeamModule,
    SmsModule,
    PushModule,
    NosqlModule,
    FunctionsModule,
    DomainsModule,
    TemplatesModule,
  ],
})
export class AppModule {}
